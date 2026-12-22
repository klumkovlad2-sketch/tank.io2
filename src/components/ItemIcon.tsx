import React from 'react';
import {
  Anchor,
  BatteryCharging,
  Biohazard,
  Bomb,
  Cog,
  Coins,
  Compass,
  Cpu,
  Crosshair,
  Crown,
  Dices,
  Droplet,
  Eye,
  Feather,
  Flame,
  FlaskConical,
  Gem,
  Hammer,
  Heart,
  Hourglass,
  KeyRound,
  Layers,
  Magnet,
  Orbit,
  Rocket,
  Shield,
  Skull,
  Snowflake,
  Sparkles,
  Star,
  Sword,
  Tornado,
  Wind,
  Zap,
} from 'lucide-react';
import { ItemIconKey } from '../game/items';

interface ItemIconProps {
  icon: ItemIconKey;
  className?: string;
  color?: string;
  strokeWidth?: number;
}

export const ItemIcon: React.FC<ItemIconProps> = ({
  icon,
  className = 'h-5 w-5',
  color,
  strokeWidth = 2.1,
}) => {
  const props = { className, style: color ? { color } : undefined, strokeWidth };
  switch (icon) {
    case 'heart': return <Heart {...props} />;
    case 'shield': return <Shield {...props} />;
    case 'sword': return <Sword {...props} />;
    case 'bolt': return <Zap {...props} />;
    case 'flame': return <Flame {...props} />;
    case 'snowflake': return <Snowflake {...props} />;
    case 'crosshair': return <Crosshair {...props} />;
    case 'star': return <Star {...props} />;
    case 'coin': return <Coins {...props} />;
    case 'key': return <KeyRound {...props} />;
    case 'bomb': return <Bomb {...props} />;
    case 'battery': return <BatteryCharging {...props} />;
    case 'magnet': return <Magnet {...props} />;
    case 'crown': return <Crown {...props} />;
    case 'dice': return <Dices {...props} />;
    case 'skull': return <Skull {...props} />;
    case 'droplet': return <Droplet {...props} />;
    case 'layers': return <Layers {...props} />;
    case 'orbit': return <Orbit {...props} />;
    case 'sparkles': return <Sparkles {...props} />;
    case 'feather': return <Feather {...props} />;
    case 'wings': return <Wind {...props} />;
    case 'gear': return <Cog {...props} />;
    case 'eye': return <Eye {...props} />;
    case 'gem': return <Gem {...props} />;
    case 'rocket': return <Rocket {...props} />;
    case 'compass': return <Compass {...props} />;
    case 'anvil': return <Hammer {...props} />;
    case 'anchor': return <Anchor {...props} />;
    case 'flask': return <FlaskConical {...props} />;
    case 'chip': return <Cpu {...props} />;
    case 'vortex': return <Tornado {...props} />;
    case 'hourglass': return <Hourglass {...props} />;
    case 'biohazard': return <Biohazard {...props} />;
    default: return <Sparkles {...props} />;
  }
};
