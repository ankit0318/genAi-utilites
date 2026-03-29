import { GoogleGenAI, Type } from "@google/genai";
import readlineSync from "readline-sync";

const genAi = new GoogleGenAI({ apiKey: "AIzaSyDt9ZGL-uM1SNd8-P7RM2R25PkSFw1AKxc" });  // Use env var for security

const getSum = ({ num1, num2 }) => {
    return num1 + num2;
};

const getWeather = async (city) => {
    try {
        const geoResponse = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`);
        if (!geoResponse.ok) throw new Error(`Geocoding API error: ${geoResponse.status}`);
        const geo = await geoResponse.json();
        if (!geo.results || geo.results.length === 0) throw new Error(`City "${city}" not found.`);

        const { latitude, longitude } = geo.results[0];
        const weatherResponse = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current_weather=true`);
        if (!weatherResponse.ok) throw new Error(`Weather API error: ${weatherResponse.status}`);
        const weather = await weatherResponse.json();
        return weather.current_weather;
    } catch (error) {
        console.error(`Error fetching weather for ${city}:`, error.message);
        return { error: `Unable to fetch weather for ${city}. Please check your connection or try again.` };
    }
};

const getSumFunctionDeclaration = {
    name: "getSum",
    description: "this function is used to compute the sum of two numbers",
    parameters: {
        type: Type.OBJECT,
        properties: {
            num1: {
                type: Type.INTEGER,
                description: "this is the first operand in sum operation"
            },
            num2: {
                type: Type.INTEGER,
                description: "this is the second operand in sum operation"
            }
        },
        required: ["num1", "num2"]
    }
};

const getWeatherFunctionDeclaration = {
    name: "getWeather",
    description: "get the current temperature for the given location",
    parameters: {
        type: Type.OBJECT,
        properties: {
            city: {
                type: Type.STRING,
                description: "this is the location name for which we need to find the temperature"
            }
        },
        required: ["city"]
    }
};

async function chatty(userProblem) {
    try {

        const chat = await genAi.chats.create({
            model: "gemini-3.1-flash-lite-preview",  // Updated to a valid model; confirm in Google AI docs
            history: [],
            config: {
                tools: [{
                    functionDeclarations: [getWeatherFunctionDeclaration, getSumFunctionDeclaration]
                }],
                systemInstruction: "Use tools if required. For general questions, answer politely. If a tool is used, provide a clear response based on the result."
            }
        });
        const response = await chat.sendMessage({ message: userProblem });

        if (response.functionCalls && response.functionCalls.length > 0) {
            const functionCall = response.functionCalls[0];
            const functions = { getSum, getWeather };
            const func = functions[functionCall.name];
            if (func) {

                const result = await func(functionCall.args);

                const finalResponse = await chat.sendMessage({
                    message: {
                        role: "tool",
                        parts: [{
                            functionResponse: {
                                name: functionCall.name,
                                response: { result: result }
                            }
                        }]
                    }
                });

                console.log(finalResponse.text);
            } else {
                console.log("Unknown function call.");
            }
        } else {
            console.log(response.text);
        }
    } catch (error) {
        console.error("Error in chatty:", error.message);
    }
}

async function main() {
    while (true) {  // Loop instead of recursion to avoid stack overflow
        const userProblem = readlineSync.question("ask your question: ");
        await chatty(userProblem);
    }
}

main();