// Handles outbound calls from Node.js services to Python model APIs.
class PythonApiClient {
  constructor({ timeoutMs = 8000 } = {}) {
    this.timeoutMs = timeoutMs;
  }

  async post(url, payload) {
    if (!url) {
      throw new Error("Python API URL is not configured.");
    }

    const abortController = new AbortController();
    const timeoutHandle = setTimeout(() => {
      abortController.abort();
    }, this.timeoutMs);

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload || {}),
        signal: abortController.signal,
      });

      let responseBody = {};

      try {
        responseBody = await response.json();
      } catch (error) {
        responseBody = {};
      }

      if (!response.ok) {
        const message =
          responseBody.error ||
          responseBody.message ||
          `Python API request failed with status ${response.status}.`;
        throw new Error(message);
      }

      return responseBody;
    } catch (error) {
      if (error && error.name === "AbortError") {
        throw new Error("Python API request timed out.");
      }

      throw error;
    } finally {
      clearTimeout(timeoutHandle);
    }
  }
}

module.exports = PythonApiClient;
