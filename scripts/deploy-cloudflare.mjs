#!/usr/bin/env node
/**
 * One-command Cloudflare Pages + Workers KV deployment script for Travel OS.
 * Uses CLOUDFLARE_API_TOKEN (and optional CLOUDFLARE_ACCOUNT_ID) from env,
 * automatically provisions/finds the `TRAVEL_OS_KV` namespace, creates the
 * `travel-os` Pages project if needed, binds KV, and deploys `public/` + `functions/`.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const PROJECT_NAME = process.env.CF_PAGES_PROJECT || 'travel-os';
const KV_TITLE = 'TRAVEL_OS_KV';
const TOKEN = process.env.CLOUDFLARE_API_TOKEN;

if (!TOKEN) {
  console.error('❌ CLOUDFLARE_API_TOKEN is not set.');
  console.error('Set CLOUDFLARE_API_TOKEN (or authenticate via `npx wrangler login`) and run `npm run deploy`.');
  process.exit(1);
}

async function cfApi(endpoint, init = {}) {
  const res = await fetch(`https://api.cloudflare.com/client/v4${endpoint}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      'Content-Type': 'application/json',
      ...(init.headers || {})
    }
  });
  const data = await res.json();
  if (!res.ok || data.success === false) {
    throw new Error(`Cloudflare API ${endpoint} failed: ${JSON.stringify(data.errors || data)}`);
  }
  return data.result;
}

async function main() {
  let accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  if (!accountId) {
    const accounts = await cfApi('/accounts?per_page=5');
    if (!accounts.length) throw new Error('No Cloudflare accounts found for this API token.');
    accountId = accounts[0].id;
    console.log(`✓ Using Cloudflare Account: ${accounts[0].name} (${accountId})`);
  }

  // 1. Find or create TRAVEL_OS_KV namespace
  const namespaces = await cfApi(`/accounts/${accountId}/storage/kv/namespaces?per_page=100`);
  let kv = namespaces.find((ns) => ns.title === KV_TITLE);
  if (!kv) {
    kv = await cfApi(`/accounts/${accountId}/storage/kv/namespaces`, {
      method: 'POST',
      body: JSON.stringify({ title: KV_TITLE })
    });
    console.log(`✓ Created Workers KV namespace ${KV_TITLE}: ${kv.id}`);
  } else {
    console.log(`✓ Found existing Workers KV namespace ${KV_TITLE}: ${kv.id}`);
  }

  // 2. Ensure Pages project exists & has TRAVEL_OS_KV binding in production + preview
  let projectExists = true;
  try {
    await cfApi(`/accounts/${accountId}/pages/projects/${PROJECT_NAME}`);
  } catch {
    projectExists = false;
  }

  if (!projectExists) {
    await cfApi(`/accounts/${accountId}/pages/projects`, {
      method: 'POST',
      body: JSON.stringify({
        name: PROJECT_NAME,
        production_branch: 'main'
      })
    });
    console.log(`✓ Created Cloudflare Pages project: ${PROJECT_NAME}`);
  }

  await cfApi(`/accounts/${accountId}/pages/projects/${PROJECT_NAME}`, {
    method: 'PATCH',
    body: JSON.stringify({
      deployment_configs: {
        production: {
          kv_namespaces: { TRAVEL_OS_KV: { namespace_id: kv.id } }
        },
        preview: {
          kv_namespaces: { TRAVEL_OS_KV: { namespace_id: kv.id } }
        }
      }
    })
  });
  console.log(`✓ Bound ${KV_TITLE} (${kv.id}) to Pages project ${PROJECT_NAME}`);

  // wrangler.toml is the source of truth for Pages bindings: write the KV id there too,
  // or `wrangler pages deploy` (and Git-connected builds) would deploy with no KV.
  const tomlPath = path.resolve('wrangler.toml');
  const toml = fs.readFileSync(tomlPath, 'utf8');
  if (!/^\[\[kv_namespaces\]\]/m.test(toml)) {
    fs.writeFileSync(tomlPath, `${toml.trimEnd()}\n\n[[kv_namespaces]]\nbinding = "TRAVEL_OS_KV"\nid = "${kv.id}"\n`);
    console.log('✓ Wrote the TRAVEL_OS_KV id into wrangler.toml (commit it so Git deploys keep sync)');
  }

  // 3. Deploy with local wrangler binary
  const wranglerBin = path.resolve('node_modules/.bin/wrangler');
  const bin = fs.existsSync(wranglerBin) ? wranglerBin : 'npx';
  const args = fs.existsSync(wranglerBin)
    ? ['pages', 'deploy', 'public', '--project-name', PROJECT_NAME, '--branch', 'main']
    : ['wrangler', 'pages', 'deploy', 'public', '--project-name', PROJECT_NAME, '--branch', 'main'];

  console.log('🚀 Deploying Travel OS to Cloudflare Pages...');
  execFileSync(bin, args, {
    stdio: 'inherit',
    env: { ...process.env, CLOUDFLARE_ACCOUNT_ID: accountId, CLOUDFLARE_API_TOKEN: TOKEN }
  });
}

main().catch((err) => {
  console.error('❌ Deployment failed:', err.message);
  process.exit(1);
});
