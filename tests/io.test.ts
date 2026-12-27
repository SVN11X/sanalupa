import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join,resolve} from 'node:path';
import {isMain,privatePath} from '../scripts/io';

test('CLI entry detection handles encoded POSIX paths and excludes imported modules',()=>{
 const entry='/tmp/Sanalupa #% ñ/scripts/cli.ts';
 const url='file:///tmp/Sanalupa%20%23%25%20%C3%B1/scripts/cli.ts';
 assert.equal(isMain(url,entry,false),true);
 assert.equal(isMain(url,'/tmp/other.ts',false),false);
 assert.equal(isMain(url,'',false),false);
});

test('CLI entry detection recognizes Windows drives, spaces and URL control characters',()=>{
 const entry=String.raw`C:\Users\usuario\My Drive\Sanalupa #% ñ\scripts\cli.ts`;
 const url='file:///C:/Users/usuario/My%20Drive/Sanalupa%20%23%25%20%C3%B1/scripts/cli.ts';
 assert.equal(isMain(url,entry,true),true);
 assert.equal(isMain(url,String.raw`C:\Users\usuario\other.ts`,true),false);
});

test('CLI entry detection recognizes Windows UNC file URLs',()=>{
 assert.equal(isMain('file://server/share/My%20Drive/scripts/cli.ts',String.raw`\\server\share\My Drive\scripts\cli.ts`,true),true);
});

test('private paths accept nested files using the native platform separator',()=>{
 const path=join('private','Sanalupa #% ñ','verification','batch.json');
 assert.equal(privatePath(path),resolve(path));
 assert.equal(privatePath(resolve(path)),resolve(path));
});

test('private paths reject root, parent traversal and similarly named sibling folders',()=>{
 for(const path of ['private','.',join('private','..','outside.json'),join('private-other','batch.json'),join('private','..')]){
  assert.throws(()=>privatePath(path),/path_must_be_inside_ignored_private_directory/);
 }
 if(process.platform==='win32'){
  const otherDrive=resolve('private').startsWith('Z:')?'Y:':'Z:';
  assert.throws(()=>privatePath(otherDrive+'\\private\\batch.json'),/path_must_be_inside_ignored_private_directory/);
 }
});
