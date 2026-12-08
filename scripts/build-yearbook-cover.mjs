// Project an original city block into a print-style isometric illustration.
import { Vector3, OrthographicCamera } from 'three';
import { writeFile } from 'node:fs/promises';

const camera = new OrthographicCamera(-8, 8, 6, -6, 0.1, 100);
camera.position.set(12, 10, 16);
camera.lookAt(0, 2.5, 0);
camera.updateMatrixWorld();
function point(x, y, z) {
  const v = new Vector3(x, y, z).project(camera);
  return [(v.x + 1) * 320, (1 - v.y) * 240].map(n => n.toFixed(1)).join(',');
}
const shapes = [];
function line(a, b, color, weight = 1) {
  shapes.push('<polyline points="' + [a,b].map(p=>point(...p)).join(' ') + '" fill="none" stroke="' + color + '" stroke-width="' + weight + '"/>');
}
function face(corners, fill) {
  shapes.push('<polygon points="' + corners.map(p=>point(...p)).join(' ') + '" fill="' + fill + '" stroke="#191919" stroke-width="1.1" stroke-linejoin="round"/>');
}
function block(x, z, w, d, floor, height, floors, bays, colors) {
  const top = floor + height;
  face([[x,top,z],[x+w,top,z],[x+w,top,z+d],[x,top,z+d]], colors[0]);
  face([[x+w,top,z],[x+w,floor,z],[x+w,floor,z+d],[x+w,top,z+d]], colors[1]);
  face([[x,top,z+d],[x+w,top,z+d],[x+w,floor,z+d],[x,floor,z+d]], colors[2]);
  for(let i=1;i<floors;i++) {
    const y = floor + i*height/floors;
    line([x,y,z+d],[x+w,y,z+d],'#343434',0.8);
    line([x+w,y,z],[x+w,y,z+d],'#282828',0.8);
  }
  for(let i=1;i<bays;i++) {
    const fx=x+w*i/bays, fz=z+d*i/bays;
    line([fx,floor,z+d],[fx,top,z+d],'#fcfcfc',1.6);
    line([x+w,floor,fz],[x+w,top,fz],'#cacaca',1);
  }
}
const orange=['#ff8b32','#dc4700','#ff6519'], concrete=['#ffffff','#9d9da0','#e9e9e9'];
for(let i=-7;i<=7;i++){
  line([i,0,-6],[i,0,6],'#aaaab0',0.55);
  line([-7,0,i],[7,0,i],'#aaaab0',0.55);
}
block(-4,-3.3,8.9,6.6,0,.26,1,1,concrete);
block(-3.6,-2.65,2.2,2.3,.26,3.4,10,8,concrete);
block(-.8,-2.65,2.55,2.25,.26,6.15,18,12,orange);
block(-.65,-2.5,2.25,1.95,6.41,.18,1,1,concrete);
block(-.22,-2.13,1.36,1.12,6.59,.4,1,6,orange);
block(2.22,-2.65,2,2.35,.26,4.45,13,8,concrete);
block(-3.5,.2,3.05,2.25,.26,2.05,6,12,orange);
block(.25,.42,2.75,2.03,.26,1.6,5,10,concrete);
const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" width="640" height="480">'+shapes.join('')+'</svg>';
await writeFile('public/yearbook-cover.svg',svg+'\n');
