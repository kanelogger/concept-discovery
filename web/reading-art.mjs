import river from './art/river.webp';
import meadow from './art/meadow.webp';
import glacier from './art/glacier.webp';
import a from './art/plate-a.webp';
import b from './art/plate-b.webp';
import c from './art/plate-c.webp';
import d from './art/plate-d.webp';
import e from './art/plate-e.webp';

import ta from './art/thumb-a.webp';
import tb from './art/thumb-b.webp';
import tc from './art/thumb-c.webp';
import td from './art/thumb-d.webp';
import te from './art/thumb-e.webp';

export const thumbs=[ta,tb,tc,td,te];
export const plates=[a,b,c,d,e];
export const features=[
  {kind:'river',src:river,question:'你用来理解世界的模型，又省略了什么？'},
  {kind:'meadow',src:meadow,question:'只改变一个环节，为什么会影响整个系统？'},
  {kind:'glacier',src:glacier,question:'反复发生的事情背后，藏着怎样的结构？'}
];
export const featureFor=card=>features.find(f=>f.kind===card?.feature);
