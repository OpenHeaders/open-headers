const { execFileSync } = require('child_process');

// afterSign (notarize.js) covers only the .app — the pkg/dmg containers
// are assembled afterwards, and Gatekeeper assesses a downloaded
// installer on its own notarization, not the payload's. This hook
// notarizes and staples every mac .pkg and .dmg once all artifacts
// exist, so first launch passes fully offline. An unsigned pkg (no
// Developer ID Installer identity in the keychain) is skipped with a
// warning instead of failing the leg — same degrade contract as the
// Windows signing steps. Stapling changes dmg bytes after latest-mac.yml
// is computed; harmless — the mac update feed downloads the zip, never
// the dmg.
//
// The upload and the wait are two calls: a runner that loses its network
// while Apple processes a submission ends the wait, not the submission
// (2026.12.0-beta.2's Intel leg), so the wait is taken up again by the
// submission's id.
const WAIT_ATTEMPTS = 5;
const WAIT_PAUSE_MS = 30_000;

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

// The status a wait ends on, or null while the submission is unanswered.
function settledStatus(output) {
    const status = answerOf(output)?.status;
    return typeof status === 'string' && status !== 'In Progress' ? status : null;
}

async function waitForSubmission(id, pauseMs = WAIT_PAUSE_MS) {
    for (let attempt = 1; ; attempt++) {
        let output;
        try {
            output = notary(['wait', id]);
        } catch (error) {
            output = error.stdout || '';
        }
        const status = settledStatus(output);
        if (status) return status;
        if (attempt === WAIT_ATTEMPTS) {
            throw new Error(`The wait for notarization ${id} ended ${WAIT_ATTEMPTS} times without Apple's answer`);
        }
        console.warn(`⚠️ The wait for notarization ${id} ended without Apple's answer (${attempt} of ${WAIT_ATTEMPTS}); waiting again`);
        await new Promise((resolve) => setTimeout(resolve, pauseMs));
    }
}

async function notarizeArtifacts(buildResult) {
    if (process.platform !== 'darwin') return [];

    const containers = (buildResult.artifactPaths || []).filter((p) => p.endsWith('.pkg') || p.endsWith('.dmg'));
    if (containers.length === 0) return [];

    if (process.env.CSC_IDENTITY_AUTO_DISCOVERY === 'false') {
        console.log('⏭️ Skipping pkg/dmg notarization for unsigned build (CSC_IDENTITY_AUTO_DISCOVERY=false)');
        return [];
    }

    const missingVars = ['APPLE_ID', 'APPLE_APP_SPECIFIC_PASSWORD', 'APPLE_TEAM_ID'].filter(
        (key) => !process.env[key]
    );
    if (missingVars.length > 0) {
        console.log(`⚠️ Skipping pkg/dmg notarization: Missing required environment variables: ${missingVars.join(', ')}`);
        return [];
    }

    for (const artifactPath of containers) {
        if (artifactPath.endsWith('.pkg')) {
            let signed = true;
            try {
                const check = execFileSync('pkgutil', ['--check-signature', artifactPath], { encoding: 'utf8' });
                signed = !check.includes('no signature');
            } catch {
                signed = false;
            }
            if (!signed) {
                console.warn(
                    `⚠️ ${artifactPath} is unsigned (no Developer ID Installer identity?) — skipping notarization`
                );
                continue;
            }
        }

        console.log(`📝 Notarizing ${artifactPath}`);
        const id = answerOf(notary(['submit', artifactPath]))?.id;
        if (!id) throw new Error(`The upload of ${artifactPath} to Apple's notary service returned no submission id`);
        console.log(`Submission ${id} uploaded; waiting for Apple's answer`);
        const status = await waitForSubmission(id);
        if (status !== 'Accepted') {
            try {
                console.error(notary(['log', id]));
            } catch {
                console.error(`The log of notarization ${id} could not be read`);
            }
            throw new Error(`Notarization of ${artifactPath} ended ${status} (submission ${id})`);
        }
        execFileSync('xcrun', ['stapler', 'staple', artifactPath], { stdio: 'inherit' });
        console.log(`✅ Notarized and stapled ${artifactPath}`);
    }
    return [];
}

module.exports = { default: notarizeArtifacts, waitForSubmission };
