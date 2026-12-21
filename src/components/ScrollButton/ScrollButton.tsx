import './scrollbutton.css'

interface ScrollButtonProps {
    label: string;
    onClick: () => void;
    src?: string;
    glyph?: 'combat' | 'features';
}

function Glyph({ kind }: { kind: 'combat' | 'features' }) {
    return kind === 'combat' ? (
        <g stroke="#14100a" strokeLinecap="round" fill="#14100a">
            <path d="M36 62 L68 30 M64 62 L32 30" strokeWidth="5.5" fill="none" />
            <path d="M34 52 L46 64 M54 64 L66 52" strokeWidth="4" fill="none" />
            <circle cx="33" cy="67" r="3" strokeWidth="1" />
            <circle cx="67" cy="67" r="3" strokeWidth="1" />
        </g>
    ) : (
        <g stroke="#14100a" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" fill="#14100a">
            <path d="M50 26 L56 42 L73 43 L60 54 L64 71 L50 62 L36 71 L40 54 L27 43 L44 42 Z" />
        </g>
    )
}

function ScrollButton({ label, onClick, src, glyph }: ScrollButtonProps) {
    return (
        <button type="button" className="scroll-button" onClick={onClick} aria-label={label} title={label}>
            {src ? <img src={src} alt="" /> : (
                <svg viewBox="0 0 100 100" aria-hidden="true">
                    <rect x="27" y="22" width="46" height="56" fill="#fffaf0" stroke="#14100a" strokeWidth="2.5" />
                    <rect x="14" y="12" width="72" height="16" rx="8" fill="#fffaf0" stroke="#14100a" strokeWidth="4" />
                    <rect x="14" y="72" width="72" height="16" rx="8" fill="#fffaf0" stroke="#14100a" strokeWidth="4" />
                    <circle cx="14" cy="20" r="4" fill="#14100a" />
                    <circle cx="86" cy="20" r="4" fill="#14100a" />
                    <circle cx="14" cy="80" r="4" fill="#14100a" />
                    <circle cx="86" cy="80" r="4" fill="#14100a" />
                    <Glyph kind={glyph!} />
                </svg>
            )}
            <span className="scroll-caption">{label}</span>
        </button>
    )
}

export default ScrollButton
