import { GoogleGenAI } from "@google/genai";
import readlineSync from "readline-sync";

const genai = new GoogleGenAI({ apiKey: "AIzaSyDt9ZGL-uM1SNd8-P7RM2R25PkSFw1AKxc" });
const models = await genai.models.list();


const chat = await genai.chats.create({

    model: "gemini-3.1-flash-lite-preview", 
    config: {
        systemInstruction: `you are a data structre mentor , you only answer data structre question . 
        if someone ask something else you will rudely reply . `
          
    },
    history: []
});


async function main() {

    const userProblem = readlineSync.question("ask your question: ");

    const response = await chat.sendMessage({
        message: userProblem,
    });


    console.log(response.text);
    main();

}

main();
