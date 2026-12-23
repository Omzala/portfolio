// Bandit's helmet, drawn flat: the site's mark in the header, the loader and the favicon.
export function Helmet({ size = 32, className = '' }) {
  return <svg className={className} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
    <path d="M12 25 8.6 9.4C8 6.600 10.700 4.600 13.200 5.800L26 12.500M52 25l3.400-15.600c.6-2.800-2.100-4.800-4.600-3.600L38 12.500" fill="#f5f3f0" className="shell" />
    <path d="M14.800 19.500 12.600 10.900 21 15.200ZM49.200 19.500l2.200-8.600L43 15.200Z" fill="#262f66" />
    <circle cx="32" cy="36" r="25" fill="#f5f3f0" className="shell" />
    <path d="M29 11.200h6v10.300h-6z" fill="#c8382b" />
    <rect x="11.500" y="21.500" width="41" height="29" rx="14.500" fill="#262f66" />
    <rect x="14.500" y="24.500" width="35" height="23" rx="11.500" fill="#918da8" />
    <path d="M14.800 37.500c1.500-6.500 7-8.600 12.200-7 2.200.7 3.900 1.900 5 3.200 1.100-1.300 2.800-2.500 5-3.200 5.200-1.600 10.700.5 12.200 7-2.600 3.300-8 4.300-12 2.100-2.200-1.200-4-1.700-5.200-1.700s-3 .5-5.200 1.700c-4 2.200-9.400 1.200-12-2.100Z" fill="#25223c" />
    <path d="M23.500 47.500c1.200-4.700 4.600-7.300 8.500-7.300s7.300 2.600 8.500 7.300Z" fill="#f1eff5" />
    <circle cx="24.300" cy="34.800" r="3" fill="#f5f3f0" /><circle cx="39.700" cy="34.800" r="3" fill="#f5f3f0" />
    <circle cx="24.700" cy="35" r="1.700" fill="#131119" /><circle cx="40.100" cy="35" r="1.700" fill="#131119" />
    <ellipse cx="32" cy="41.500" rx="2.700" ry="1.900" fill="#131119" />
  </svg>;
}

// The whole of Bandit, drawn flat, for browsers without WebGL.
export default function RaccoonArt({ className = '' }) {
  return <svg className={className} viewBox="0 0 200 270" fill="none" aria-hidden="true">
    <path d="M136 196c30 4 46-14 42-44-2-13 12-18 17-6 11 30-9 68-56 66Z" fill="#918da8" />
    <path d="M176 142c4-10 16-7 18 3l-17 7ZM178 164l16-1c-1 9-3 15-6 21l-14-7ZM168 185l12 11c-6 6-13 10-20 12l-4-16Z" fill="#25223c" />
    <rect x="66" y="222" width="28" height="30" rx="10" fill="#c8382b" /><rect x="106" y="222" width="28" height="30" rx="10" fill="#c8382b" />
    <rect x="58" y="242" width="38" height="22" rx="10" fill="#f5f3f0" /><rect x="104" y="242" width="38" height="22" rx="10" fill="#f5f3f0" />
    <path d="M56 258h42v2a6 6 0 0 1-6 6H62a6 6 0 0 1-6-6ZM102 258h42v2a6 6 0 0 1-6 6h-30a6 6 0 0 1-6-6Z" fill="#262f66" />
    <path d="M60 156c-20 6-31 26-32 46-.4 8 12 9 14 1 3-13 11-20 22-22ZM140 156c20 6 31 26 32 46 .4 8-12 9-14 1-3-13-11-20-22-22Z" fill="#c8382b" />
    <circle cx="35" cy="208" r="11" fill="#f5f3f0" /><circle cx="165" cy="208" r="11" fill="#f5f3f0" />
    <path d="M56 176c0-24 18-38 44-38s44 14 44 38v32c0 16-18 26-44 26s-44-10-44-26Z" fill="#c8382b" />
    <path d="M74 146h9v84h-9zM117 146h9v84h-9z" fill="#f5f3f0" />
    <path d="M56 200h88v10H56z" fill="#262f66" /><rect x="90" y="198" width="20" height="14" rx="3" fill="#f5f3f0" />
    <rect x="82" y="162" width="36" height="24" rx="5" fill="#f5f3f0" /><rect x="88" y="167" width="24" height="7" rx="2" fill="#262f66" />
    <path d="M36 58 26 22c-2-8 6-14 13-10l34 22M164 58l10-36c2-8-6-14-13-10l-34 22" fill="#f5f3f0" />
    <path d="m43 44-7-23 22 14ZM157 44l7-23-22 14Z" fill="#262f66" />
    <circle cx="100" cy="86" r="66" fill="#f5f3f0" />
    <path d="M91 20.600h18V52H91z" fill="#c8382b" />
    <circle cx="33" cy="90" r="15" fill="#c8382b" /><circle cx="167" cy="90" r="15" fill="#c8382b" />
    <rect x="42" y="50" width="116" height="80" rx="40" fill="#262f66" /><rect x="50" y="58" width="100" height="64" rx="32" fill="#918da8" />
    <path d="M58 82c4-12 14-16 26-13 7 2 12 6 16 11 4-5 9-9 16-11 12-3 22 1 26 13l-9 5-66-1Z" fill="#f1eff5" />
    <path d="M50.500 94c4-15 18-20 32-16 8 2 14 5 17.500 9 3.500-4 9.500-7 17.500-9 14-4 28 1 32 16-7 11-21 14-33 8-7-3.500-13-5-16.500-5s-9.500 1.500-16.500 5c-12 6-26 3-33-8Z" fill="#25223c" />
    <path d="M94 58h12l-3 26h-6Z" fill="#25223c" />
    <path d="M74 122c2-14 12-23 26-23s24 9 26 23Z" fill="#f1eff5" />
    <circle cx="79" cy="88" r="9.500" fill="#f5f3f0" /><circle cx="121" cy="88" r="9.500" fill="#f5f3f0" />
    <circle cx="80" cy="89" r="6.500" fill="#8a4f22" /><circle cx="122" cy="89" r="6.500" fill="#8a4f22" /><circle cx="80" cy="89" r="4.200" fill="#131119" /><circle cx="122" cy="89" r="4.200" fill="#131119" />
    <circle cx="82" cy="86.500" r="1.800" fill="#fff" /><circle cx="124" cy="86.500" r="1.800" fill="#fff" />
    <ellipse cx="100" cy="102" rx="7" ry="5" fill="#131119" /><path d="M93 111q7 7 14 0" stroke="#131119" strokeWidth="2.200" strokeLinecap="round" />
  </svg>;
}
