import { symbols } from "./lib/symbols.mjs";
import { plates, thumbs } from "./reading-art.mjs";

const subjectStyles = [
  [/思维|元认知/,"compass","#286458"], [/心理/,"mind","#b7654e"],
  [/数学|统计/,"sigma","#5a7d9c"], [/微观经济/,"coin","#aa7833"],
  [/物理|化学/,"atom","#657b4c"], [/生物/,"leaf","#478570"],
  [/工程/,"orbit","#587598"], [/系统|决策/,"network","#8878a1"],
  [/管理|商业/,"briefcase","#bf7743"], [/金融/,"chart","#718346"],
  [/会计/,"pen","#7e6d68"], [/法学/,"law","#9f5d50"],
  [/历史|哲学/,"temple","#6f6981"], [/品格/,"star","#98763e"]
];
export function subjectStyle(title) {
  const rank=subjectStyles.findIndex(([pattern])=>pattern.test(title));
  const [,icon,hue]=subjectStyles[rank]??[null,"pages","#627d73"];
  return {icon,hue,rank:rank<0?subjectStyles.length:rank};
}

export function Icon({name, size=20, ...props}) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <path d={symbols[name]??symbols.pages}/>
  </svg>;
}

export function Tool({icon,label,size=20,className="",children,...props}) {
  return <button type="button" className={"tool "+className} aria-label={label} data-hint={label} {...props}>
    {icon && <Icon name={icon} size={size}/>}{children}
  </button>;
}

export function Drawing({card,className=""}) {
  const idx=card?.art;
  if(!Number.isInteger(idx)||!plates[Math.floor(idx/12)])return <span className={"drawing glyph "+className} aria-hidden="true">
    <Icon name={subjectStyle(card?.disciplines?.[0]).icon} size="60%"/></span>;
  return <span aria-hidden="true" className={"drawing "+className}
    style={{"--small-art":'url("'+thumbs[Math.floor(idx/12)]+'")',
      "--large-art":'url("'+plates[Math.floor(idx/12)]+'")',backgroundPosition:(idx%4)*100/3+"% "+Math.floor(idx%12/4)*50+"%"}}/>;
}

export function Bookmark({card,room}) {
  if(!card || !room.byId.has(card.id))return null;
  const id=card.id;
  if(room.isBinned(id)) return <Tool icon="restore" label="恢复卡片" size={21} className="restore-card" onClick={()=>room.restore(id)}/>;
  const saved=room.isSaved(id);
  return <Tool icon="star" size={19} className={"save-card"+(saved?" marked":"")} data-do="bookmark" data-value={id}
    label={saved?"取消收藏":"收藏"} aria-pressed={saved} onClick={()=>room.setSaved(id,!saved)}/>;
}

export function ThemeButton({room}) {
  return <Tool icon={room.dark?"sun":"moon"} label={room.dark?"日间模式":"夜间模式"}
    aria-pressed={room.dark} data-do="theme" onClick={room.toggleTheme}/>;
}

export function Counter({name,room,onClick}) {
  const isBin=name==="bin", count=(isBin?room.binIds:room.savedIds).length;
  return <Tool icon={isBin?"bin":"star"} label={isBin?"回收站":"我的收藏"} className="counter" data-do={name} onClick={onClick}>
    <small data-count={name} className={count?"":"zero"}>{count}</small></Tool>;
}

export function ViewPicker({stacks=false,onList,onDeck,disabled=false}) {
  return <div className="view-picker">
    <Tool icon="list" label="列表视图" className={stacks?"":"picked"} aria-pressed={!stacks} data-do="list" onClick={onList} size={19}/>
    <Tool icon="stack" id="library-deck" label="卡堆阅读" className={stacks?"picked":""} aria-pressed={stacks} data-do="deck" onClick={onDeck} disabled={disabled} size={19}/>
  </div>;
}
