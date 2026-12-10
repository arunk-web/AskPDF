const findReleventChunks = require('./vectorSearch');
const { GoogleGenerativeAI } = require('@google/generative-ai');

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// Primary = lighter model (kam load), fallback = dusra model
// Dono model names Google AI Studio docs mein verify kar lena
const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];

const NOT_FOUND_MSG = "I don't know based on the document.";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Retry tab karo jab server busy ho (429/500/503) ya network error ho (status undefined, e.g. "fetch failed")
const isRetryable = (err) => {
    const status = err?.status;
    if ([429, 500, 503].includes(status)) return true;
    if (status === undefined) return true;
    return false;
};

const buildPrompt = (contextText, userQuery) => `You are a helpful assistant. Answer the question using the context below.
If the context has relevant information, answer clearly even if it is partial.
Only say "${NOT_FOUND_MSG}" if the context has nothing related to the question.

Context:
${contextText}

Question: ${userQuery}`;

// Pehle primary model, phir fallback. Har model par 3 attempts.
const generateWithRetry = async (prompt, { stream = false } = {}) => {
    let lastError;

    for (const modelName of MODELS) {
        const model = genAI.getGenerativeModel({ model: modelName });

        for (let attempt = 1; attempt <= 3; attempt++) {
            try {
                const result = stream
                    ? await model.generateContentStream(prompt)
                    : await model.generateContent(prompt);
                console.log(`Using model: ${modelName}`);
                return result;
            } catch (err) {
                lastError = err;
                console.warn(`${modelName} attempt ${attempt} failed: ${err.message}`);

                if (!isRetryable(err)) break; // agle model par jaao (jaise 404 = galat model name)

                if (attempt < 3) await sleep(1000 * 2 ** (attempt - 1)); // 1s, 2s
            }
        }
    }

    throw lastError;
};

// real-time streaming answer
const getAnswerStream = async (documentId, userQuery, res) => {
    try {
        const relevantChunks = await findReleventChunks(documentId, userQuery);

        if (relevantChunks.length === 0) {
            res.write(NOT_FOUND_MSG);
            res.end();
            return;
        }

        const prompt = buildPrompt(relevantChunks.join('\n\n'), userQuery);
        const result = await generateWithRetry(prompt, { stream: true });

        for await (const chunk of result.stream) {
            res.write(chunk.text());
        }
        res.end();
    } catch (error) {
        console.error('getAnswerStream ERROR:', error.message);

        const busy = [429, 503].includes(error?.status);
        res.write(
            busy
                ? "AI service abhi busy hai. Thodi der baad dobara try karein."
                : "Answer generate karne mein error aaya. Backend logs check karein."
        );
        res.end();
    }
};

// non-streaming answer
const getAnswer = async (documentId, userQuery) => {
    const relevantChunks = await findReleventChunks(documentId, userQuery);

    if (relevantChunks.length === 0) {
        return NOT_FOUND_MSG;
    }

    const prompt = buildPrompt(relevantChunks.join('\n\n'), userQuery);
    const result = await generateWithRetry(prompt);
    return result.response.text();
};

module.exports = { getAnswer, getAnswerStream };