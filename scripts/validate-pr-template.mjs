/*
 * Purpose: Validate PR body content against required sections and checked checklist items.
 * Public API: Command-line script used by `npm run ci:policy` in CI and local pre-PR checks.
 * Notes: In local runs, pass `--file <path>` pointing to a markdown file containing the PR body.
 */

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const REQUIRED_SECTIONS = Object.freeze([
  'What changed',
  'Why',
  'Tests',
  'Audit questions affected',
  'Security notes',
  'Architecture / dependency notes',
  'Risks',
]);

const REQUIRED_CHECKBOXES = Object.freeze([
  'I read AGENTS.md and the agentic workflow guide.',
  'I ran npm run ci:quality locally.',
  'I ran npm run ci:policy against a PR body file in docs/pr-messages/.',
  'I ran the applicable local checks for this change.',
  'I listed the audit IDs affected by this change.',
  'I checked security sinks and trust boundaries.',
  'I checked architecture boundaries.',
  'I checked dependency and lockfile impact.',
  'I requested human review.',
  'I stored this PR body under docs/pr-messages/.',
]);

const REQUIRED_LAYER_CHECKBOXES = Object.freeze([
  '`src/core/` has no DOM or fetch references.',
  '`src/infra/` has no DOM references.',
  'All HN API HTML content is sanitized via DOMPurify before insertion.',
  'All fetch calls use AbortController with timeout.',
  'Live-data polling respects 5-second throttle minimum.',
]);

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const PR_MESSAGE_DIRECTORY = path.join('docs', 'pr-messages');

const parseFileArgument = (argv) => {
  for (let index = 2; index < argv.length; index += 1) {
    const token = argv[index];

    if (token === '--file') {
      const filePath = argv[index + 1];

      if (!filePath) {
        throw new Error('Expected a file path after --file.');
      }

      return filePath;
    }

    if (token.startsWith('--file=')) {
      const filePath = token.slice('--file='.length);

      if (filePath.length === 0) {
        throw new Error('Expected a non-empty file path for --file option.');
      }

      return filePath;
    }
  }

  return undefined;
};

const resolveEventPath = () =>
  process.env.GITHUB_EVENT_PATH || process.env.GITEA_EVENT_PATH || process.env.EVENT_PATH;

const getCurrentBranchName = () => {
  const result = spawnSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], {
    encoding: 'utf8',
  });

  if (typeof result.status === 'number' && result.status === 0) {
    return result.stdout.trim();
  }

  return '';
};

const extractTicketFromBranchName = (branchName) => {
  const match = branchName.match(/\b(T0-\d+|TA-\d+|TB-\d+|TC-\d+)\b/i);
  return match ? match[1].toUpperCase() : undefined;
};

const resolveAutoLocalFilePath = () => {
  const branchName = getCurrentBranchName();
  const ticketId = extractTicketFromBranchName(branchName);

  if (!ticketId) {
    return undefined;
  }

  const candidatePath = path.join(PR_MESSAGE_DIRECTORY, `${ticketId}.md`);
  return existsSync(candidatePath) ? candidatePath : undefined;
};

const loadBodyFromEvent = (eventPath) => {
  if (!existsSync(eventPath)) {
    throw new Error(`Event payload was not found at "${eventPath}".`);
  }

  const eventPayload = JSON.parse(readFileSync(eventPath, 'utf8'));
  return eventPayload.pull_request?.body ?? '';
};

const loadBodyFromFile = (filePath) => {
  if (!existsSync(filePath)) {
    throw new Error(`PR body file was not found at "${filePath}".`);
  }

  return readFileSync(filePath, 'utf8');
};

const resolveBodySource = (argv) => {
  const eventPath = resolveEventPath();

  if (eventPath) {
    return {
      body: loadBodyFromEvent(eventPath),
      sourceLabel: `event payload (${eventPath})`,
    };
  }

  const filePath = parseFileArgument(argv);

  if (filePath) {
    return {
      body: loadBodyFromFile(filePath),
      sourceLabel: `file (${path.relative(process.cwd(), filePath)})`,
    };
  }

  const autoFilePath = resolveAutoLocalFilePath();

  if (autoFilePath) {
    return {
      body: loadBodyFromFile(autoFilePath),
      sourceLabel: `auto-file (${path.relative(process.cwd(), autoFilePath)})`,
    };
  }

  throw new Error(
    'Missing PR body source. Use --file <path> locally, rely on GITHUB_EVENT_PATH/GITEA_EVENT_PATH in CI, or use a branch name containing T0-*/TA-*/TB-*/TC-* with a matching docs/pr-messages/<ticket>.md file.',
  );
};

const findMissingSections = (body) =>
  REQUIRED_SECTIONS.filter((sectionTitle) => {
    const sectionPattern = new RegExp(String.raw`^##\s+${escapeRegex(sectionTitle)}\s*$`, 'im');
    return !sectionPattern.test(body);
  });

const findMissingCheckedItems = (body, labels) =>
  labels.filter((label) => {
    const checkedItemPattern = new RegExp(
      String.raw`^\s*- \[[xX]\]\s+${escapeRegex(label)}\s*$`,
      'im',
    );
    return !checkedItemPattern.test(body);
  });

const source = resolveBodySource(process.argv);
const missingSections = findMissingSections(source.body);
const missingChecks = findMissingCheckedItems(source.body, REQUIRED_CHECKBOXES);
const missingLayerChecks = findMissingCheckedItems(source.body, REQUIRED_LAYER_CHECKBOXES);

if (missingSections.length > 0 || missingChecks.length > 0 || missingLayerChecks.length > 0) {
  const reportLines = [];

  if (missingSections.length > 0) {
    reportLines.push(`Missing required PR sections: ${missingSections.join(', ')}`);
  }

  if (missingChecks.length > 0) {
    reportLines.push(`Missing required checklist items: ${missingChecks.join(', ')}`);
  }

  if (missingLayerChecks.length > 0) {
    reportLines.push(
      `Missing required layer-boundary checklist items: ${missingLayerChecks.join(', ')}`,
    );
  }

  throw new Error(reportLines.join('\n'));
}

console.log(`PR template validation passed (${source.sourceLabel}).`);
