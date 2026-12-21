import fs from 'node:fs/promises';
const emails=[process.env.JARDIN_OWNER_EMAIL,process.env.JARDIN_PARTNER_EMAIL].map(v=>v?.trim().toLowerCase());
if(emails.some(v=>!v||!/^[-a-z0-9._+]+@gmail\.com$/.test(v))||emails[0]===emails[1])throw Error('Two distinct Gmail addresses are required.');
const file='firestore.rules';
const rules=await fs.readFile(file,'utf8');
if(!rules.includes("'owner@example.invalid','partner@example.invalid'"))throw Error('Expected fail-closed template not found.');
await fs.writeFile(file,rules.replace("'owner@example.invalid','partner@example.invalid'","'"+emails.join("','")+"'"));
console.log('Production allowlist prepared.');
