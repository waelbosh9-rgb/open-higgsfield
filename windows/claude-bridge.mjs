/* Lets the Claude desktop app talk to the clip studio on this computer. Claude
   starts it and speaks over standard input and output, one JSON message a line;
   each is passed to the studio. The studio's address is read fresh from its
   file, so a new address needs no change here. */
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";

const file = process.argv[2];

async function pass(line) {
  let message;
  try {
    message = JSON.parse(line);
  } catch {
    return;
  }
  const fail = (text) => {
    if (message.id === undefined || message.id === null) return;
    process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id: message.id, error: { code: -32000, message: text } })}\n`);
  };
  try {
    const address = readFileSync(file, "utf8").trim();
    const response = await fetch(address, { method: "POST", headers: { "Content-Type": "application/json" }, body: line });
    if (response.status === 202) return;
    if (!response.ok) return fail("The clip studio did not accept the connection. Run Connect Claude again.");
    process.stdout.write(`${JSON.stringify(await response.json())}\n`);
  } catch {
    fail("The clip studio is not running. Start it with Start Clip Studio, then try again.");
  }
}

createInterface({ input: process.stdin }).on("line", (line) => void pass(line));
