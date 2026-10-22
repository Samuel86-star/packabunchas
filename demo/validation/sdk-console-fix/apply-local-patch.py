"""Apply/restore this exact, user-authorized local Devtools patch. App must be closed."""
import hashlib,json,os,pathlib,shutil,subprocess,sys
APP=pathlib.Path('/Applications/wechatwebdevtools.app')
BACKUP=pathlib.Path('/Users/maerun/Library/Application Support/CodexBackups/wechat-devtools-sdk-console-20261022-2609231')
ROOT=pathlib.Path(__file__).resolve().parent
FILES=['Contents/Resources/app.asar','Contents/MacOS/Electron','Contents/_CodeSignature/CodeResources','Contents/Info.plist']
def sha(p):
 h=hashlib.sha256()
 with p.open('rb') as f:
  for block in iter(lambda:f.read(4194304),b''):h.update(block)
 return h.hexdigest()
def closed():
 p=subprocess.run(['pgrep','-f','^/Applications/wechatwebdevtools.app/Contents/MacOS/Electron'],capture_output=True,text=True)
 if p.returncode!=1:raise RuntimeError('Close Wechat Devtools before applying or restoring')
def restore(check_current=False):
 manifest=json.loads((BACKUP/'manifest.json').read_text())
 if check_current:assert sha(APP/FILES[0])==manifest['patchArchiveSha256'],'Installed app changed; do not restore across official updates'
 for name,expected in manifest['original'].items():assert sha(BACKUP/name)==expected,name
 for name in FILES:shutil.copy2(BACKUP/name,APP/name)
 for name,expected in manifest['original'].items():assert sha(APP/name)==expected,name
 print('Restored original app files byte-for-byte from '+str(BACKUP))
def main():
 closed()
 if sys.argv[1:] == ['--restore']:restore(check_current=True);return
 if sys.argv[1:] != ['--apply']:raise RuntimeError('Use --apply or --restore')
 checks=json.loads((ROOT/'patch-tests.json').read_text())
 candidate=pathlib.Path('/tmp/wechat-sdk-console-fixed.asar')
 assert checks['result']=='PASS' and checks['cases']==36
 assert sha(APP/FILES[0])==checks['originalArchiveSha256'],'Installed version changed; refusing patch'
 assert sha(candidate)==checks['patchedArchiveSha256'],'Candidate changed; refusing patch'
 BACKUP.mkdir(parents=True,exist_ok=False)
 manifest={'application':str(APP),'original':{name:sha(APP/name) for name in FILES},'patchArchiveSha256':checks['patchedArchiveSha256']}
 for name in FILES:
  dest=BACKUP/name;dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(APP/name,dest)
  assert sha(dest)==manifest['original'][name],name
 (BACKUP/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
 shutil.copy2(__file__,BACKUP/'apply-local-patch.py')
 for args,name in [(['codesign','-d','--entitlements','-',str(APP)],'entitlements-before.txt'),(['codesign','-dv',str(APP)],'codesign-before.txt')]:
  p=subprocess.run(args,capture_output=True,text=True);(BACKUP/name).write_text(p.stdout+p.stderr)
 try:
  temporary=APP/'Contents/Resources/app.asar.codex-tmp'
  shutil.copy2(candidate,temporary);os.replace(temporary,APP/FILES[0])
  assert sha(APP/FILES[0])==checks['patchedArchiveSha256']
  args=['codesign','--force','--sign','-','--preserve-metadata=identifier,entitlements,flags,runtime',str(APP)]
  p=subprocess.run(args,capture_output=True,text=True)
  (ROOT/'codesign-apply.txt').write_text('exit='+str(p.returncode)+'\n'+p.stdout+p.stderr)
  if p.returncode:raise RuntimeError('Local signing failed: '+p.stderr)
  p=subprocess.run(['codesign','--verify','--deep','--strict','--verbose=2',str(APP)],capture_output=True,text=True)
  (ROOT/'signature-verification-after.txt').write_text('exit='+str(p.returncode)+'\n'+p.stdout+p.stderr)
  if p.returncode:raise RuntimeError('Signature verification failed: '+p.stderr)
  p=subprocess.run(['codesign','-d','--entitlements','-',str(APP)],capture_output=True,text=True)
  (ROOT/'entitlements-after.txt').write_text(p.stdout+p.stderr)
  before=(BACKUP/'entitlements-before.txt').read_text();after=p.stdout+p.stderr
  assert before==after,'Entitlements changed unexpectedly'
  result={'status':'applied','backup':str(BACKUP),'filesAfter':{name:sha(APP/name) for name in FILES},'signatureVerification':'PASS','entitlementsUnchanged':True,'userApproval':'explicit 2026-10-22: 允许备份并应用本机补丁'}
  (ROOT/'installation.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n');print(json.dumps(result,ensure_ascii=False,indent=2))
 except BaseException:
  restore();raise
if __name__=='__main__':main()
