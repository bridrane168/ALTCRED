const axios = require("axios");
const { spawn } = require("child_process");
const path = require("path");

const ROOT_DIR = path.resolve(__dirname, "../../..");
const ML_SERVICE_DIR = path.join(ROOT_DIR, "ml-service");
const PYTHON_EXECUTABLE = process.env.PYTHON_PATH || "python";
const HEALTH_TIMEOUT_MS = 15000;

const serviceRegistry = {
  xgboost: {
    scriptName: "xgboost_api.py",
    healthUrl: "http://127.0.0.1:6000/health",
    process: null,
    startupPromise: null,
  },
  gru: {
    scriptName: "gru_api.py",
    healthUrl: "http://127.0.0.1:7000/health",
    process: null,
    startupPromise: null,
  },
};

function delay(milliseconds) {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

async function isHealthy(healthUrl) {
  try {
    const response = await axios.get(healthUrl, { timeout: 2000 });
    return response && response.data && response.data.status === "ok";
  } catch (error) {
    return false;
  }
}

function logProcessOutput(serviceName, childProcess) {
  if (childProcess.stdout) {
    childProcess.stdout.on("data", (chunk) => {
      process.stdout.write(`[ml:${serviceName}] ${chunk}`);
    });
  }

  if (childProcess.stderr) {
    childProcess.stderr.on("data", (chunk) => {
      process.stderr.write(`[ml:${serviceName}] ${chunk}`);
    });
  }
}

async function waitForHealth(healthUrl, timeoutMs = HEALTH_TIMEOUT_MS) {
  const startTime = Date.now();

  while (Date.now() - startTime < timeoutMs) {
    if (await isHealthy(healthUrl)) {
      return true;
    }

    await delay(500);
  }

  return false;
}

async function ensureService(serviceName) {
  const service = serviceRegistry[serviceName];

  if (!service) {
    throw new Error(`Unknown ML service '${serviceName}'.`);
  }

  if (await isHealthy(service.healthUrl)) {
    return;
  }

  if (service.startupPromise) {
    return service.startupPromise;
  }

  service.startupPromise = (async () => {
    const scriptPath = path.join(ML_SERVICE_DIR, service.scriptName);
    const childProcess = spawn(PYTHON_EXECUTABLE, [scriptPath], {
      cwd: ML_SERVICE_DIR,
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });

    service.process = childProcess;
    logProcessOutput(serviceName, childProcess);

    childProcess.on("exit", (code) => {
      if (service.process === childProcess) {
        service.process = null;
      }
      service.startupPromise = null;
      if (code !== 0) {
        console.error(`[ml:${serviceName}] exited with code ${code}`);
      }
    });

    childProcess.on("error", (error) => {
      console.error(`[ml:${serviceName}] failed to start: ${error.message}`);
    });

    const healthy = await waitForHealth(service.healthUrl);

    if (!healthy) {
      service.startupPromise = null;
      throw new Error(
        `${serviceName} ML service failed to become healthy at ${service.healthUrl}.`
      );
    }

    service.startupPromise = null;
  })();

  return service.startupPromise;
}

module.exports = {
  ensureService,
};
