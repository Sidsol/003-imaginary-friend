
// Companion character SVG illustrations
// Each returns an SVG element sized to fill its container

const COMPANIONS = [
  {
    id: 'pip',
    name: 'Pip',
    color: '#F4956A',
    bg: 'linear-gradient(160deg, #fde2c8 0%, #f9c5a0 100%)',
    emoji: '🟠',
    personality: 'Curious & playful',
    tagline: 'Always asking why!',
  },
  {
    id: 'mochi',
    name: 'Mochi',
    color: '#E8C4D8',
    bg: 'linear-gradient(160deg, #fce8f3 0%, #f0d0e8 100%)',
    emoji: '🌸',
    personality: 'Sweet & gentle',
    tagline: 'Loves stories & hugs!',
  },
  {
    id: 'violet',
    name: 'Violet',
    color: '#B8A0E0',
    bg: 'linear-gradient(160deg, #e8e0f8 0%, #d0c0f0 100%)',
    emoji: '💜',
    personality: 'Clever & imaginative',
    tagline: 'Dreams up adventures!',
  },
  {
    id: 'sunny',
    name: 'Sunny',
    color: '#F5D06A',
    bg: 'linear-gradient(160deg, #fdf5cc 0%, #f8e89a 100%)',
    emoji: '☀️',
    personality: 'Energetic & funny',
    tagline: 'Makes everything fun!',
  },
  {
    id: 'minty',
    name: 'Minty',
    color: '#7EDAD0',
    bg: 'linear-gradient(160deg, #d0f5f0 0%, #a8e8e0 100%)',
    emoji: '🌿',
    personality: 'Calm & wise',
    tagline: 'Knows so many things!',
  },
];

// SVG blob character for each companion
function PipSVG({ animate }) {
  return (
    <svg viewBox="0 0 200 220" fill="none" xmlns="http://www.w3.org/2000/svg" style={{width:'100%',height:'100%',filter:'drop-shadow(0 16px 32px rgba(244,149,106,0.35))'}}>
      {/* body */}
      <ellipse cx="100" cy="140" rx="72" ry="68" fill="url(#pipBody)"/>
      <defs>
        <radialGradient id="pipBody" cx="40%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#FFBC8E"/>
          <stop offset="100%" stopColor="#E8734A"/>
        </radialGradient>
      </defs>
      {/* antenna */}
      <path d="M100 72 Q96 52 104 40 Q108 32 106 24" stroke="#E8734A" strokeWidth="5" strokeLinecap="round" fill="none"/>
      <circle cx="106" cy="22" r="7" fill="#FF9966"/>
      {/* spots */}
      <circle cx="80" cy="125" r="5" fill="rgba(255,255,255,0.3)"/>
      <circle cx="95" cy="112" r="4" fill="rgba(255,255,255,0.25)"/>
      <circle cx="113" cy="118" r="6" fill="rgba(255,255,255,0.25)"/>
      <circle cx="125" cy="108" r="3" fill="rgba(255,255,255,0.2)"/>
      <circle cx="70" cy="138" r="4" fill="rgba(255,255,255,0.2)"/>
      {/* blush */}
      <ellipse cx="68" cy="158" rx="12" ry="8" fill="rgba(255,120,80,0.35)"/>
      <ellipse cx="132" cy="158" rx="12" ry="8" fill="rgba(255,120,80,0.35)"/>
      {/* eyes */}
      <circle cx="84" cy="138" r="10" fill="#1a1a2e"/>
      <circle cx="116" cy="138" r="10" fill="#1a1a2e"/>
      <circle cx="87" cy="134" r="4" fill="white"/>
      <circle cx="119" cy="134" r="4" fill="white"/>
      {/* smile */}
      <path d="M86 158 Q100 172 114 158" stroke="#1a1a2e" strokeWidth="4" strokeLinecap="round" fill="none"/>
      {/* feet */}
      <ellipse cx="80" cy="204" rx="18" ry="10" fill="#E8734A"/>
      <ellipse cx="120" cy="204" rx="18" ry="10" fill="#E8734A"/>
    </svg>
  );
}

function MochiSVG() {
  return (
    <svg viewBox="0 0 200 220" fill="none" xmlns="http://www.w3.org/2000/svg" style={{width:'100%',height:'100%',filter:'drop-shadow(0 16px 32px rgba(232,196,216,0.45))'}}>
      <defs>
        <radialGradient id="mochiBody" cx="38%" cy="32%" r="65%">
          <stop offset="0%" stopColor="#FFF0F8"/>
          <stop offset="100%" stopColor="#F0C8E0"/>
        </radialGradient>
      </defs>
      {/* body */}
      <ellipse cx="100" cy="138" rx="75" ry="72" fill="url(#mochiBody)"/>
      {/* ears */}
      <ellipse cx="65" cy="75" rx="18" ry="28" fill="#F8D8EC" transform="rotate(-15 65 75)"/>
      <ellipse cx="135" cy="75" rx="18" ry="28" fill="#F8D8EC" transform="rotate(15 135 75)"/>
      <ellipse cx="65" cy="75" rx="10" ry="18" fill="#FFB8D8" transform="rotate(-15 65 75)"/>
      <ellipse cx="135" cy="75" rx="10" ry="18" fill="#FFB8D8" transform="rotate(15 135 75)"/>
      {/* blush */}
      <ellipse cx="68" cy="152" rx="14" ry="9" fill="rgba(255,150,180,0.4)"/>
      <ellipse cx="132" cy="152" rx="14" ry="9" fill="rgba(255,150,180,0.4)"/>
      {/* eyes — happy curved */}
      <path d="M78 132 Q84 124 90 132" stroke="#1a1a2e" strokeWidth="4" strokeLinecap="round" fill="none"/>
      <path d="M110 132 Q116 124 122 132" stroke="#1a1a2e" strokeWidth="4" strokeLinecap="round" fill="none"/>
      {/* tiny nose */}
      <ellipse cx="100" cy="144" rx="5" ry="3.5" fill="#F08888"/>
      {/* mouth */}
      <path d="M90 152 Q100 162 110 152" stroke="#1a1a2e" strokeWidth="3.5" strokeLinecap="round" fill="none"/>
      {/* feet */}
      <ellipse cx="78" cy="206" rx="20" ry="11" fill="#F0C0D8"/>
      <ellipse cx="122" cy="206" rx="20" ry="11" fill="#F0C0D8"/>
    </svg>
  );
}

function VioletSVG() {
  return (
    <svg viewBox="0 0 200 220" fill="none" xmlns="http://www.w3.org/2000/svg" style={{width:'100%',height:'100%',filter:'drop-shadow(0 16px 32px rgba(184,160,224,0.45))'}}>
      <defs>
        <radialGradient id="violetBody" cx="38%" cy="32%" r="65%">
          <stop offset="0%" stopColor="#DDD0F8"/>
          <stop offset="100%" stopColor="#A88DD8"/>
        </radialGradient>
      </defs>
      {/* body */}
      <ellipse cx="100" cy="140" rx="70" ry="68" fill="url(#violetBody)"/>
      {/* head tuft */}
      <ellipse cx="100" cy="76" rx="22" ry="16" fill="#C4B0EC"/>
      <ellipse cx="86" cy="70" rx="13" ry="10" fill="#D0C0F4" transform="rotate(-20 86 70)"/>
      <ellipse cx="114" cy="70" rx="13" ry="10" fill="#D0C0F4" transform="rotate(20 114 70)"/>
      {/* blush */}
      <ellipse cx="68" cy="155" rx="13" ry="8" fill="rgba(220,130,200,0.45)"/>
      <ellipse cx="132" cy="155" rx="13" ry="8" fill="rgba(220,130,200,0.45)"/>
      {/* eyes */}
      <circle cx="85" cy="138" r="10" fill="#1a1a2e"/>
      <circle cx="115" cy="138" r="10" fill="#1a1a2e"/>
      <circle cx="88" cy="134" r="4" fill="white"/>
      <circle cx="118" cy="134" r="4" fill="white"/>
      {/* beak */}
      <path d="M94 152 L100 162 L106 152 Z" fill="#FFB870"/>
      {/* feet */}
      <ellipse cx="80" cy="204" rx="18" ry="10" fill="#9878C8"/>
      <ellipse cx="120" cy="204" rx="18" ry="10" fill="#9878C8"/>
    </svg>
  );
}

function SunnySVG() {
  return (
    <svg viewBox="0 0 200 220" fill="none" xmlns="http://www.w3.org/2000/svg" style={{width:'100%',height:'100%',filter:'drop-shadow(0 16px 32px rgba(245,208,106,0.45))'}}>
      <defs>
        <radialGradient id="sunnyBody" cx="38%" cy="32%" r="65%">
          <stop offset="0%" stopColor="#FFEEA0"/>
          <stop offset="100%" stopColor="#F5C840"/>
        </radialGradient>
      </defs>
      {/* rays */}
      {[0,45,90,135,180,225,270,315].map((angle,i) => (
        <line key={i}
          x1={100 + Math.cos(angle*Math.PI/180)*72}
          y1={130 + Math.sin(angle*Math.PI/180)*72}
          x2={100 + Math.cos(angle*Math.PI/180)*88}
          y2={130 + Math.sin(angle*Math.PI/180)*88}
          stroke="#F5C840" strokeWidth="6" strokeLinecap="round"/>
      ))}
      {/* body */}
      <circle cx="100" cy="130" r="70" fill="url(#sunnyBody)"/>
      {/* blush */}
      <ellipse cx="68" cy="148" rx="13" ry="8" fill="rgba(255,160,60,0.4)"/>
      <ellipse cx="132" cy="148" rx="13" ry="8" fill="rgba(255,160,60,0.4)"/>
      {/* eyes */}
      <circle cx="84" cy="128" r="11" fill="#1a1a2e"/>
      <circle cx="116" cy="128" r="11" fill="#1a1a2e"/>
      <circle cx="87" cy="123" r="4.5" fill="white"/>
      <circle cx="119" cy="123" r="4.5" fill="white"/>
      {/* big grin */}
      <path d="M78 148 Q100 170 122 148" stroke="#1a1a2e" strokeWidth="4.5" strokeLinecap="round" fill="none"/>
    </svg>
  );
}

function MintySVG() {
  return (
    <svg viewBox="0 0 200 220" fill="none" xmlns="http://www.w3.org/2000/svg" style={{width:'100%',height:'100%',filter:'drop-shadow(0 16px 32px rgba(126,218,208,0.45))'}}>
      <defs>
        <radialGradient id="mintyBody" cx="38%" cy="32%" r="65%">
          <stop offset="0%" stopColor="#C0F2EC"/>
          <stop offset="100%" stopColor="#5CC8BC"/>
        </radialGradient>
      </defs>
      {/* body — slightly squished */}
      <ellipse cx="100" cy="142" rx="78" ry="65" fill="url(#mintyBody)"/>
      {/* leaf on head */}
      <path d="M100 80 Q118 58 108 44 Q88 62 100 80Z" fill="#48B4A8"/>
      <path d="M100 80 Q82 58 92 44 Q112 62 100 80Z" fill="#68D4C8"/>
      {/* blush */}
      <ellipse cx="68" cy="152" rx="13" ry="8" fill="rgba(60,200,180,0.35)"/>
      <ellipse cx="132" cy="152" rx="13" ry="8" fill="rgba(60,200,180,0.35)"/>
      {/* eyes — big curious */}
      <circle cx="84" cy="136" r="11" fill="#1a1a2e"/>
      <circle cx="116" cy="136" r="11" fill="#1a1a2e"/>
      <circle cx="87" cy="131" r="4.5" fill="white"/>
      <circle cx="119" cy="131" r="4.5" fill="white"/>
      {/* gentle smile */}
      <path d="M88 156 Q100 166 112 156" stroke="#1a1a2e" strokeWidth="4" strokeLinecap="round" fill="none"/>
      {/* tiny arms */}
      <path d="M26 148 Q18 138 28 126" stroke="#5CC8BC" strokeWidth="10" strokeLinecap="round" fill="none"/>
      <path d="M174 148 Q182 138 172 126" stroke="#5CC8BC" strokeWidth="10" strokeLinecap="round" fill="none"/>
    </svg>
  );
}

const CompanionSVGs = { pip: PipSVG, mochi: MochiSVG, violet: VioletSVG, sunny: SunnySVG, minty: MintySVG };

Object.assign(window, { COMPANIONS, CompanionSVGs });
