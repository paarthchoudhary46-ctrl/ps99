import Image from 'next/image';

export function GameArt({name, className = '', priority = false}: {
  name: 'gem'|'huge'|'titanic'|'giant'|'egg'|'enchant'|'cat'|'board'|'booth'|'daycare'|'mastery'|'diamonds'|'lucky'|'block'|'present'|'flag'|'bag'|'token'|'chest';
  className?: string;
  priority?: boolean;
}) {
  return <Image alt="" src={`/game/${name}.webp`} width={320} height={320}
    priority={priority} className={className} unoptimized />;
}

export function Diamond() {
  return <GameArt name="gem" className="price-diamond" />;
}
