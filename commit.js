#!/usr/bin/env node

const { execSync } = require('child_process');
const { LLM_MODEL_NAME, LLM_HOST, LLM_PORT } = require('./config');

function getStagedDiff() {
  try {
    const diff = execSync('git diff --staged', { encoding: 'utf8' });
    return diff;
  } catch (error) {
    return '';
  }
}

async function fetchLLM(prompt) {
  const response = await fetch(`http://${LLM_HOST}:${LLM_PORT}/api/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: LLM_MODEL_NAME,
      messages: [
        {
          role: 'user',
          content: prompt
        }
      ],
      stream: false
    })
  });

  if (!response.ok) {
    throw new Error(`HTTP error: ${response.status}`);
  }

  return response.json();
}

async function main() {
  const diff = getStagedDiff();

  if (!diff || diff.trim() === '') {
    console.error('Error: No staged changes found.');
    console.error('Please stage your changes with `git add` before generating a commit message.');
    process.exit(1);
  }

  const prompt = `Generate a concise, conventional commit message (following Conventional Commits format like "feat: add user authentication" or "fix: resolve login bug") for the following git diff. Only output the commit message, nothing else:

${diff}`;

  try {
    console.log(`Generating commit message using ${LLM_MODEL_NAME}...\n`);
    const startTime = Date.now();
    const response = await fetchLLM(prompt);
    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    const commitMessage = response.message?.content?.trim();

    if (commitMessage) {
      console.log(commitMessage);
      console.log(`\n(Generated in ${duration}s)`);
    } else {
      console.error('Error: Failed to generate commit message from LLM.');
      process.exit(1);
    }
  } catch (error) {
    console.error('Error connecting to LLM:', error.message);
    console.error(`Make sure the LLM server is running at http://${LLM_HOST}:${LLM_PORT}`);
    process.exit(1);
  }
}

main();
