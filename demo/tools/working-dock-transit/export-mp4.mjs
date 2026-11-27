import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';

const [capture,output,frames='1920']=process.argv.slice(2);
if(!capture||!output)throw new Error('Usage: node export-mp4.mjs <frame directory> <output directory> [frame count]');
await mkdir(output,{recursive:true});
const encode=args=>execFileSync(process.env.FFMPEG??'/opt/homebrew/bin/ffmpeg',
 ['-hide_banner','-loglevel','error','-y',...args],{stdio:'inherit'});
const codec=['-an','-c:v','libx264','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart'];
const video=visit=>resolve(output,'lobby-'+visit+'-visit-320.mp4');
for(const visit of ['first','return']){
 encode(['-framerate','24','-i',resolve(capture,visit,'%04d.png'),'-frames:v',frames,...codec,video(visit)]);
}
encode(['-i',video('first'),'-i',video('return'),'-filter_complex','[0:v][1:v]hstack=inputs=2[v]','-map','[v]',...codec,resolve(output,'lobby-first-return-320.mp4')]);
