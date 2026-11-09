// Verification artifacts must not overwrite the separately maintained design atlases.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
export async function runtimeCaptureDirectory(name){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),`packabunchas-${name}-`));
 console.log(`Runtime verification screenshots: ${dir}`);
 return pathToFileURL(dir+path.sep);
}
