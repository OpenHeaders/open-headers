const { execFileSync } = require('child_process');

// Apple's notary service, as both mac hooks reach it: the .app after
// signing (notarize.js), each pkg and dmg once they exist
// (notarize-artifacts.js).
//
// The upload and the wait are two calls: a runner that loses its network
// while Apple processes a submission ends the wait, not the submission
// (the Intel leg of 2026.12.0-beta.2 on a dmg, of 2026.12.2-beta.1 on the
// .app), so the wait is taken up again by the submission's id. An upload
// that returns no id and a staple that fails are made again as well: each
// needs the network once more, and neither changes what Apple holds.
const UPLOAD_ATTEMPTS = 3;
const WAIT_ATTEMPTS = 5;
const STAPLE_ATTEMPTS = 3;
const PAUSE_MS = 30_000;

function notary(args) {
    return execFileSync(
        'xcrun',
        [
            'notarytool',
            ...args,
            '--apple-id',
            process.env.APPLE_ID,
            '--password',
            process.env.APPLE_APP_SPECIFIC_PASSWORD,
            '--team-id',
            process.env.APPLE_TEAM_ID,
            '--output-format',
            'json',
        ],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }
    );
}

// What notarytool printed, whether it ended well or not.
function printedBy(args) {
    try {
        return notary(args);
    } catch (error) {
        return error.stdout || '';
    }
}

// notarytool's JSON answer, without any progress line printed beside it;
// null when there is none (a dropped connection).
function answerOf(output) {
    const start = output.indexOf('{');
    const end = output.lastIndexOf('}');
    if (start === -1 || end < start) return null;
    try {
        return JSON.parse(output.slice(start, end + 1));
    } catch {
        return null;
    }
}

// `step` made again until it returns something, `attempts` times at most.
async function until(attempts, pauseMs, failure, step) {
    for (let attempt = 1; ; attempt++) {
        const result = step();
        if (result) return result;
        if (attempt === attempts) throw new Error(`${failure}, ${attempts} times`);
        console.warn(`⚠️ ${failure} (${attempt} of ${attempts}); trying again`);
        await new Promise((resolve) => setTimeout(resolve, pauseMs));
    }
}

// The id Apple gives an uploaded file.
function upload(filePath, pauseMs = PAUSE_MS) {
    return until(
        UPLOAD_ATTEMPTS,
        pauseMs,
        `The upload of ${filePath} to Apple's notary service returned no submission id`,
        () => {
            const id = answerOf(printedBy(['submit', filePath]))?.id;
            return typeof id === 'string' ? id : null;
        }
    );
}

// The status a submission's wait ends on.
function waitForSubmission(id, pauseMs = PAUSE_MS) {
    return until(WAIT_ATTEMPTS, pauseMs, `The wait for notarization ${id} ended without Apple's answer`, () => {
        const status = answerOf(printedBy(['wait', id]))?.status;
        return typeof status === 'string' && status !== 'In Progress' ? status : null;
    });
}

function staple(targetPath, pauseMs = PAUSE_MS) {
    return until(STAPLE_ATTEMPTS, pauseMs, `The notarization ticket could not be stapled to ${targetPath}`, () => {
        try {
            execFileSync('xcrun', ['stapler', 'staple', targetPath], { stdio: 'inherit' });
            return true;
        } catch {
            return false;
        }
    });
}

// Uploads `uploadPath`, waits for Apple's answer and staples the ticket
// to `staplePath` — the same file for a pkg or a dmg, the .app for the
// zip that carries it up.
async function notarize(uploadPath, staplePath = uploadPath, pauseMs = PAUSE_MS) {
    const id = await upload(uploadPath, pauseMs);
    console.log(`Submission ${id} uploaded; waiting for Apple's answer`);
    const status = await waitForSubmission(id, pauseMs);
    if (status !== 'Accepted') {
        try {
            console.error(notary(['log', id]));
        } catch {
            console.error(`The log of notarization ${id} could not be read`);
        }
        throw new Error(`Notarization of ${staplePath} ended ${status} (submission ${id})`);
    }
    await staple(staplePath, pauseMs);
}

module.exports = { notarize, waitForSubmission };
