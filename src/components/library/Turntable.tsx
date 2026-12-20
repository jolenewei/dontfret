import { RecordDisc } from '../RecordDisc';

export function Turntable({ playing }: { playing: boolean }) {
  return (
    <div aria-hidden="true" className="turntable" data-playing={playing}>
      <svg viewBox="0 0 236 174" fill="white" stroke="#20201f" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2">
        <path d="M18 152L19 165Q27 167 42 165L43 152M192 153L193 165L216 164L216 154" />
        <path d="M7 138L7 150Q6 158 14 158Q110 161 221 158Q230 159 229 151L229 136" />
        <path d="M7 15Q7 8 16 8Q80 6 140 8L220 7Q230 7 229 17Q231 72 229 143Q229 150 222 150Q117 153 14 150Q6 150 7 141Q5 86 7 15Z" />
        <path d="M15 21L15 39M15 45L15 49M199 144L219 143" strokeWidth="1.2" />
        <path d="M175 123L177 136L189 135L188 123Z" />
        <circle cx="207" cy="128" r="9" />
        <path d="M207 127L212 122" />
        <circle cx="90" cy="79" r="68" strokeWidth="1.2" />
        <circle cx="196" cy="32" r="13" />
        <circle cx="196" cy="32" r="8" />
      </svg>
      <div className="platter"><RecordDisc /></div>
      <svg className="tonearm" viewBox="0 0 236 174" fill="white" stroke="#20201f" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M193 29L191 87L179 100L183 104L197 90L199 29Z" />
        <path d="M181 96L187 102L176 114L168 108Z" fill="#20201f" />
        <path d="M175 106L180 101" stroke="white" strokeWidth="1.3" />
      </svg>
    </div>
  );
}
