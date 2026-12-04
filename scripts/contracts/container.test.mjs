import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=file=>readFileSync(new URL(`../../${file}`,import.meta.url),'utf8').replace(/^\s*#.*$/gm,'');
test('production and preview containers use the CI Node major and the same patch-pinned runtime',()=>{
  const workflow=read('.github/workflows/pages.yml');
  const major=/node-version:\s*['"]?(\d+)/.exec(workflow)?.[1];
  assert(major,'workflow must pin a Node major');
  const images=['services/Dockerfile','test/services/Dockerfile'].map(file=>{
    const images=[...read(file).matchAll(/^FROM\s+(\S+)/gm)].map(match=>match[1]);
    assert(images.length>0);
    for(const image of images)assert.match(image,new RegExp(`^node:${major}\\.\\d+\\.\\d+-alpine$`));
    assert.match(read(file),/^USER\s+node:node\s*$/m);
    return images.at(-1);
  });
  assert.equal(images[0],images[1]);
});
for(const file of ['services/docker-compose.yml','test/services/docker-compose.test.yml']) {
  test(`${file}: declares an unprivileged read-only service without network-wide binding`,()=>{
    const source=read(file);
    assert.match(source,/^    read_only:\s*true\s*$/m);
    assert.match(source,/^    user:\s*["']1000:1000["']\s*$/m);
    assert.match(source,/^    security_opt:\s*\n\s+- no-new-privileges:true\s*$/m);
    assert.match(source,/^    cap_drop:\s*\n\s+- ALL\s*$/m);
    assert.match(source,/^      - ["']127\.0\.0\.1:8080:8080["']\s*$/m);
    assert.doesNotMatch(source,/^\s*privileged:\s*true\s*$/m);
    for(const key of ['read_only','user','security_opt','cap_drop','ports'])assert.equal([...source.matchAll(new RegExp(`^    ${key}:`,'gm'))].length,1,`one effective ${key} declaration`);
  });
}
test('production secrets are required from the environment, with no preview fallback',()=>{
  const source=read('services/docker-compose.yml');
  for(const key of ['JWT_SECRET','AUTH_API_KEY']) {
    assert.match(source,new RegExp(`\\$\\{${key}:\\?[^}]+\\}`));
    assert.doesNotMatch(source,new RegExp(`\\$\\{${key}:-`));
  }
});
