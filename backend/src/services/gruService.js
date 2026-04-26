const axios = require("axios");
const { ensureService } = require("./mlServiceManager");
const { loadGruReferenceSequences } = require("../utils/mlDatasetRepository");

const GRU_API_URL = "http://127.0.0.1:7000/predict-gru";

function toNumber(value) {
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : 0;
}

function flattenSequence(sequence = []) {
  return sequence.flat().map((value) => toNumber(value));
}

function getFallbackGruScore(sequence = []) {
  const references = loadGruReferenceSequences();

  if (!references.length || !Array.isArray(sequence) || sequence.length === 0) {
    return null;
  }

  const flattenedInput = flattenSequence(sequence);

  const scoredReferences = references
    .map((reference) => {
      const flattenedReference = flattenSequence(reference.sequence);
      const maxLength = Math.max(flattenedInput.length, flattenedReference.length);

      let distance = 0;
      for (let index = 0; index < maxLength; index += 1) {
        const inputValue = flattenedInput[index] || 0;
        const referenceValue = flattenedReference[index] || 0;
        const scale = Math.max(Math.abs(inputValue), Math.abs(referenceValue), 1);
        const normalizedDifference = (inputValue - referenceValue) / scale;
        distance += normalizedDifference * normalizedDifference;
      }

      return {
        distance: Math.sqrt(distance),
        target: toNumber(reference.target),
      };
    })
    .sort((left, right) => left.distance - right.distance)
    .slice(0, 5);

  if (!scoredReferences.length) {
    return null;
  }

  const weightedTotal = scoredReferences.reduce((sum, reference) => {
    const weight = 1 / Math.max(reference.distance, 0.001);
    return sum + reference.target * weight;
  }, 0);
  const totalWeight = scoredReferences.reduce((sum, reference) => {
    const weight = 1 / Math.max(reference.distance, 0.001);
    return sum + weight;
  }, 0);

  return totalWeight > 0 ? weightedTotal / totalWeight : null;
}

async function getGRUScore(sequence = []) {
  if (!Array.isArray(sequence) || sequence.length === 0) {
    return null;
  }

  try {
    await ensureService("gru");
    const response = await axios.post(
      GRU_API_URL,
      { sequence },
      {
        timeout: 8000,
        headers: {
          "Content-Type": "application/json",
        },
      }
    );

    const score = Number(response && response.data && response.data.gruScore);
    return Number.isFinite(score) ? score : null;
  } catch (error) {
    console.error(`[ml:gru] prediction failed: ${error.message}`);
    const fallbackScore = getFallbackGruScore(sequence);

    if (Number.isFinite(fallbackScore)) {
      console.warn("[ml:gru] using dataset-backed fallback predictor.");
      return fallbackScore;
    }

    return null;
  }
}

module.exports = {
  getGRUScore,
};
