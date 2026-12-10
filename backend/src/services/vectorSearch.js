// const Chunk = require('../models/Chunk')
// const generateEmbeddings = require('../services/embedder')

// const cosineSimilarity = (vecA,vecB) => {
//     let dotProduct = 0;
//     let magA = 0;
//     let magB = 0;

//     for(let i = 0 ; i < vecA.length ; i++){
//         dotProduct += vecA[i]*vecB[i];
//         magA += vecA[i]*vecA[i];
//         magB += vecB[i]*vecB[i];
//     }
//     return dotProduct/(Math.sqrt(magA)*Math.sqrt(magB)) ; 
// }

// const findReleventChunks = async(documentId,userQuestion) => {
//     const userQuery = await generateEmbeddings(userQuestion);
//     const chunkGroup = await Chunk.find({documentId});

//     const similarityArray = []

//     for(let i = 0 ; i < chunkGroup.length ; i++){
//         let currentValue = cosineSimilarity(chunkGroup[i].embedding,userQuery);
//         similarityArray.push({score: currentValue , text : chunkGroup[i].text});
//     }

//     similarityArray.sort((a,b) => b.score - a.score);
//     console.log(similarityArray.slice(0, 3)); 
    
//     const filter = similarityArray.filter((item) => item.score >= 0.5);
//     const topChunks = filter.slice(0,5);
//     return topChunks.map((item) => item.text);
// }

// module.exports = findReleventChunks;



const Chunk = require('../models/Chunk');
const generateEmbeddings = require('../services/embedder');

const TOP_K = 5;
const MIN_SCORE = 0.3;

const cosineSimilarity = (vecA, vecB) => {
    let dotProduct = 0, magA = 0, magB = 0;
    for (let i = 0; i < vecA.length; i++) {
        dotProduct += vecA[i] * vecB[i];
        magA += vecA[i] * vecA[i];
        magB += vecB[i] * vecB[i];
    }
    return dotProduct / (Math.sqrt(magA) * Math.sqrt(magB));
};

const findReleventChunks = async (documentId, userQuestion) => {
    const userQuery = await generateEmbeddings(userQuestion, 'RETRIEVAL_QUERY');
    const chunkGroup = await Chunk.find({ documentId });

    console.log('EMBEDDING DIM (query/chunk):', userQuery.length, chunkGroup[0]?.embedding.length);
    console.log('TOTAL CHUNKS:', chunkGroup.length);

    const scored = chunkGroup.map((c) => ({
        score: cosineSimilarity(c.embedding, userQuery),
        text: c.text,
    }));

    scored.sort((a, b) => b.score - a.score);

    scored.slice(0, TOP_K).forEach((item, idx) => {
        console.log(`#${idx + 1} score=${item.score.toFixed(3)} | ${item.text.slice(0, 100).replace(/\n/g, ' ')}`);
    });

    return scored
        .filter((item) => item.score >= MIN_SCORE)
        .slice(0, TOP_K)
        .map((item) => item.text);
};

module.exports = findReleventChunks;