import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync, mkdtempSync, mkdirSync, readFileSync, realpathSync, rmSync, unlinkSync, writeFileSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const repository = 'Naik1437/TripSphere';
const projectId = 'prj_LphLk9qaIL1bAnxYdivAlqirwmNA';
const production = 'tripsphere-psi.vercel.app';
const preview = 'tripsphere-stripe-d074406-20261201.vercel.app';
const protectedPreview = 'dpl_3Mzze36Vn5JnSxotJVDtRNfWeZtC';
const requirements = ['runtime', 'containers'];
const [prNumber, head, runId, tag, mode] = process.argv.slice(2);
const usage = 'Usage: node scripts/release.mjs PR FULL_TESTED_SHA CI_RUN vMAJOR.MINOR.PATCH [--execute]';
const command = (program,args,options={}) => execFileSync(program,args,{encoding:'utf8',timeout:60000,stdio:['ignore','pipe','pipe'],windowsHide:true,...options}).trim();
const parseGh = (...args) => JSON.parse(command('gh',args));
const github = endpoint => parseGh('api','repos/'+repository+'/'+endpoint);

function vercel(args,cwd=process.cwd()) {
 const cli = ['--yes','vercel@68.0.0',...args];
 const options = {cwd,timeout:600000};
 if (process.platform !== 'win32') return command('npx',cli,options);
 assert(cli.every(arg=>/^[A-Za-z0-9./_:=?-]+$/.test(arg)),'Unexpected Vercel CLI argument');
 return command(process.env.ComSpec || 'cmd.exe',['/d','/s','/c','npx '+cli.join(' ')],options);
}
const vercelApi = endpoint => JSON.parse(vercel(['api',endpoint]));
const aliasTarget = hostname => vercelApi('/v4/aliases/'+hostname).deploymentId;

function gate() {
 const pr=parseGh('pr','view',prNumber,'--repo',repository,'--json','state,headRefOid,baseRefName,author,reviewDecision,mergeCommit,autoMergeRequest');
 const run=parseGh('run','view',runId,'--repo',repository,'--json','headSha,conclusion,event,workflowName,jobs');
 assert.equal(pr.baseRefName,'main');
 assert.equal(pr.headRefOid,head,'PR head differs from release input');
 assert.equal(run.headSha,head,'CI SHA differs from release input');
 assert.equal(run.conclusion,'success','CI is pending or failed');
 assert.equal(run.event,'pull_request');
 assert.equal(run.workflowName,'Runtime verification');
 const protection=github('branches/main/protection');
 assert(protection.enforce_admins.enabled&&protection.required_status_checks.strict&&protection.required_pull_request_reviews.dismiss_stale_reviews);
 assert(protection.required_pull_request_reviews.required_approving_review_count>=1);
 const checks=github('commits/'+head+'/check-runs?per_page=100').check_runs;
 for (const name of requirements) {
  const required=protection.required_status_checks.checks.find(check=>check.context===name);
  assert(required,'Missing required check '+name);
  const latest=checks.filter(check=>check.name===name&&(required.app_id<0||check.app.id===required.app_id)).sort((a,b)=>b.id-a.id)[0];
  assert.equal(latest?.conclusion,'success','Latest required check failed or is pending '+name);
  assert(run.jobs.some(job=>job.name===name&&job.conclusion==='success'),'CI run lacks passing job '+name);
 }
 if (pr.state==='OPEN') return {waiting:true,review:pr.reviewDecision,autoMerge:!!pr.autoMergeRequest};
 assert.equal(pr.state,'MERGED','PR did not merge');
 const reviewPages=parseGh('api','--paginate','--slurp','repos/'+repository+'/pulls/'+prNumber+'/reviews?per_page=100');
 const latestReviews=new Map();
 for(const review of reviewPages.flat()) {
  if(review.user&&['APPROVED','CHANGES_REQUESTED','DISMISSED'].includes(review.state)) latestReviews.set(review.user.login,review);
 }
 const approvals=[...latestReviews.values()].filter(review=>review.state==='APPROVED'&&review.commit_id===head&&review.user.type==='User'&&review.user.login!==pr.author.login);
 assert(approvals.length>=protection.required_pull_request_reviews.required_approving_review_count,'Independent approval at the tested commit is missing');
 const merge=pr.mergeCommit.oid;
 assert.equal(github('git/ref/heads/main').object.sha,merge,'main differs from the approved merge');
 assert.equal(github('git/commits/'+merge).tree.sha,github('git/commits/'+head).tree.sha,'Merged content differs from tested content');
 return {waiting:false,merge};
}

async function verifyPublic(host) {
 const origin='https://'+host;
 const response=await fetch(origin,{redirect:'manual',signal:AbortSignal.timeout(15000)});
 assert.equal(response.status,200,'Homepage HTTP failure for '+host);
 const readiness=await fetch(origin+'/health/ready',{redirect:'manual',signal:AbortSignal.timeout(15000)});
 assert.equal(readiness.status,200,'Readiness HTTP failure for '+host);
 assert.equal((await readiness.json()).status,'ready','Unhealthy response for '+host);
}
async function ready(host) {
 for(let attempt=0;attempt<3;attempt++){
  try { await verifyPublic(host); return; }
  catch(error){if(attempt===2)throw error;}
  await new Promise(resolve=>setTimeout(resolve,5000));
 }
}
async function release(merge) {
 const link=JSON.parse(readFileSync('.vercel/project.json','utf8'));
 assert.equal(link.projectId,projectId,'Wrong Vercel project');
 assert.equal(aliasTarget(preview),protectedPreview,'Preview target changed');
 const previous=aliasTarget(production);
 assert(!command('git',['ls-remote','--tags','https://github.com/'+repository+'.git','refs/tags/'+tag]),'Remote tag already exists');
 assert(!command('git',['tag','--list',tag]),'Local tag already exists');
 command('git',['cat-file','-e',head+'^{commit}']);
 const tempRoot=realpathSync(os.tmpdir());
 const folder=mkdtempSync(path.join(tempRoot,'tripsphere-release-'));
 const archive=path.join(folder,'source.tar');
 try{
  command('git',['archive','--format=tar','--output='+archive,head]);
  command('tar',['-xf',archive,'-C',folder]);
  unlinkSync(archive);
  mkdirSync(path.join(folder,'.vercel'));
  writeFileSync(path.join(folder,'.vercel','project.json'),JSON.stringify(link));
  const target=new URL(vercel(['deploy','--environment','production','--skip-domain','--yes','--meta','releaseSourceSha='+head],folder));
  assert.equal(target.protocol,'https:');
  assert(target.hostname.endsWith('.vercel.app'));
  const staged=vercelApi('/v13/deployments/'+target.hostname);
  assert.equal(staged.meta?.releaseSourceSha,head);
  assert.equal(staged.projectId,projectId);
  assert.equal(staged.readyState,'READY');
  assert.equal(staged.target,'production');
  assert.equal(JSON.parse(vercel(['curl',target.origin+'/health/ready'])).status,'ready');
  assert.equal(gate().merge,merge,'Release approval changed during staging');
  assert.equal(aliasTarget(production),previous,'Production target changed during staging');
  try{
   vercel(['promote',staged.id,'--yes','--timeout','5m']);
   assert.equal(aliasTarget(production),staged.id);
   await ready(production);
   assert.equal(aliasTarget(preview),protectedPreview);
   await ready(preview);
  }catch(error){
   if(aliasTarget(production)===staged.id){
    vercel(['rollback',previous,'--yes']);
    assert.equal(aliasTarget(production),previous);
    await ready(production);
    console.error('Rolled back to '+previous);
   }
   throw error;
  }
  console.log(JSON.stringify({released:staged.id,previous,merge,head}));
  command('git',['tag','-a',tag,merge,'-m','TripSphere release '+head]);
  command('git',['push','https://github.com/'+repository+'.git','refs/tags/'+tag]);
  console.log('Pushed release tag '+tag);
 }finally{
  const expected=path.resolve(folder);
  if(existsSync(expected)&&path.dirname(expected)===tempRoot&&path.basename(expected).startsWith('tripsphere-release-')&&realpathSync(expected)===expected) rmSync(expected,{recursive:true});
 }
}
try{
 assert(/^\d+$/.test(prNumber)&&/^[0-9a-f]{40}$/.test(head)&&/^\d+$/.test(runId)&&/^v\d+\.\d+\.\d+$/.test(tag)&&(!mode||mode==='--execute'),usage);
 const approval=gate();
 if(approval.waiting){console.log(JSON.stringify(approval));if(mode==='--execute')process.exitCode=1;}
 else if(mode==='--execute')await release(approval.merge);
 else console.log(JSON.stringify({readyToRelease:true,head,runId,tag,...approval}));
}catch(error){
 console.error(error.status===undefined?error.message:'Release command failed. Inspect GitHub and Vercel status before retrying.');
 process.exitCode=1;
}
