import {execFileSync} from 'node:child_process';import {readFileSync} from 'node:fs';
const files=execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);let failures=0;
for(const file of files){if(/\.docx$|ASSESSMENT_MATRIX|PROJECT_STATUS|MASTER_EXECUTION|original-document|phase1\//i.test(file)){console.error('Confidential path rejected: '+file);failures++;continue;}const value=readFileSync(file,'utf8');if(/-----BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY-----|(?:sk_live_|sk_test_|rk_live_|re_)[A-Za-z0-9]{24,}|gh[pousr]_[A-Za-z0-9]{30,}|AKIA[A-Z0-9]{16}/.test(value)){console.error('Potential credential in '+file);failures++;}}
console.log(JSON.stringify({files:files.length,failures}));process.exitCode=failures?1:0;
