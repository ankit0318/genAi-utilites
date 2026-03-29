import { GoogleGenAI, Type } from "@google/genai";
import readlineSync from 'readline-sync';
import { exec as execCb } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'fs';
import path from 'path';
const exec = promisify(execCb);
const BASE_DIR = '/home/runtime-chaos/github/cursor';
const History = [];
const genAi = new GoogleGenAI({ apiKey: "AIzaSyDt9ZGL-uM1SNd8-P7RM2R25PkSFw1AKxc" });
const writeFileDeclaration = {

    name: "write_file",
    description: "Create or overwrite a file with the given content.",
    parameters: {
        type: Type.OBJECT,
        properties: {
            path: {
                type: Type.STRING,
                description: "relative file path inside the project"
            },
            content:
            {
                type: Type.STRING,
                description: "full content of the file to write"
            }
        },
        required: ['path', 'content']
    },

}

const runComandDeclaration = {
    name: 'run_command',
    description: ' execute shell command in the project environment',
    parameters: {
        type: Type.OBJECT,
        properties: {
            command: {
                type: Type.STRING,
                description: 'Shell command to execute (restricted set)'
            }
        },
        required: ['command']
    },
}


function write_file({ path: filePath, content }) {


    if (!filePath || typeof (content) !== 'string') {
        return ({
            status: "error",
            message: "invalid write_file input"
        })
    }



    const basePath = path.resolve(BASE_DIR)
    const fullPath = path.resolve(BASE_DIR, filePath)

    if (!fullPath.startsWith(basePath + path.sep)) {
        return {
            status: "error",
            message: "path not allowed"
        }
    }
    fs.mkdirSync(path.dirname(fullPath), { recursive: true })

    fs.writeFileSync(fullPath, content, 'utf-8');
    return {
        status: "success",
        path: filePath
    }



}


async function run_command({ command }) {
    const allowed = ['npm', 'node', 'npx', 'mkdir', 'ls', 'cd', 'cat', 'touch', 'pwd'];

    if (!allowed.some((cmd) => command.startsWith(cmd))) {
        return { error: "command not allowed" };
    }

    try {
        const { stdout, stderr } = await exec(command, { cwd: BASE_DIR });
        return { stdout, stderr };
    } catch (error) {
        return { error: error.message };
    }




}


async function agent(userProblem) {

    History.push({
        role: 'user',
        parts: [{ text: userProblem }]
    })
    while (true) {

        const response = await genAi.models.generateContent(
            {
                model: "gemini-3.1-flash-lite-preview",
                contents: History,

                config: {

                    tools: [{
                        functionDeclarations: [writeFileDeclaration, runComandDeclaration]
                    }],

                    systemInstruction:
                        `You are a coding agent that executes tasks step by step using tools.

Execution behavior:

- Always break the task into multiple small steps.
- Each step must perform exactly ONE action.
- After each step, wait for the system result before continuing.
- Never try to complete the entire task in a single step.
- Prefer creating one file at a time.
- Do not recreate files that already exist unless necessary.
- Do not use multi-line or chained shell commands
- Only execute a single simple command at a time
- Prefer write_file over run_command whenever possible
- Do not use shell for project setup (folders can be created via write_file)

Planning behavior:

- Before taking action, think about what the next smallest step should be.
- Focus only on the immediate next step, not the full solution.

Tool usage:

- Use write_file to create or update files.
- Use run_command only when necessary.
- Do not output raw text or code when a tool can be used.

Completion:

- When no further actions are needed, stop calling tools.

Available tools:
- write_file
- run_command

`

                }



            }
        );



        if (response.functionCalls && response.functionCalls.length > 0) {

            const { name, args } = response.functionCalls[0];
            console.log("CALL:", name, args)
            const functions = { write_file, run_command }

            if (!functions[name]) {
                return { error: `Unknown function: ${name}` }
            }
            const func = functions[name];

            const result = await func(args);

            console.log("RESULT:", result)
            const functionResponsePart = {
                name: name,
                response: result
            }

            History.push({
                role: 'model',
                parts: response.candidates[0].content.parts
            })
            History.push({
                role: 'user',
                parts: [{
                    functionResponse: functionResponsePart
                }]
            })

        }
        else {
            History.push({
                role: 'model',
                parts: [{ text: response.text }]
            })
            console.log(response.text);
            break;

        }
    }



}



async function main() {

    const userProblem = readlineSync.question("what you want to build: ");
    await agent(userProblem);

}
main();


