import { memo } from "react";

// Curved limbs with a lit ridge, painted in back-to-front order.
const limbs = [
  [18, "M645 422 Q573 427 575 358 T545 291"],
  [15, "M662 410 C704 411 713 350 772 367 S854 399 882 379"],
  [27, "M627 403 C645 354 603 345 561 329 S499 305 450 250"],
  [7, "M539 319 C498 294 468 334 422 304"],
  [5, "M542 320 Q498 289 514 239"],
  [22, "M625 405 C667 382 609 349 652 293 S699 268 721 216"],
  [9, "M646 303 Q680 253 640 212"],
  [6, "M655 298 Q667 283 712 282"],
  [35, "M607 451 C645 392 662 340 719 333 S786 313 788 267"],
  [9, "M730 332 Q790 325 849 280"],
  [7, "M750 328 C795 321 804 352 849 339"],
  [31, "M652 386 Q615 420 624 446 C674 522 594 516 592 575"],
  [16, "M619 481 C636 551 700 517 699 573"],
  [18, "M630 464 C696 495 765 447 790 515 S866 560 880 544"],
  [10, "M738 476 Q728 548 778 574"],
  [6, "M764 490 Q842 509 855 525"],
] as const;

function Limb({ d, width, gold = false }: { d: string; width: number; gold?: boolean }) {
  return (
    <g>
      {(gold ? ["#86522c", "#e79945", "#ffda80", "#fff8bd"] : ["#281d1b", "#4e3425", "#845737", "#c49562"]).map(
        (stroke, i) => (
          <g key={stroke} stroke={stroke} opacity={i === 3 ? 0.55 : 1}>
            {[1, 0.86, 0.72, 0.58, 0.44, 0.3, 0.18].map((scale, k) => (
              <path
                key={k}
                d={d}
                pathLength="100"
                strokeDasharray={`${12 + k * 14.67} 110`}
                strokeWidth={width * scale * [1, 0.81, 0.46, 0.13][i]}
                transform={`translate(${-width * scale * i * 0.059} ${-width * scale * i * 0.099})`}
              />
            ))}
          </g>
        ),
      )}
    </g>
  );
}

const shoots = [
  [566, 330, -22, 0.65],
  [686, 356, 30, 0.72],
  [736, 365, 92, 0.63],
  [765, 442, 58, 0.8],
  [466, 268, -57, 1],
  [512, 270, -7, 1],
  [460, 317, -82, 1],
  [657, 233, -48, 1],
  [661, 223, 14, 1.08],
  [694, 259, 28, 1.18],
  [679, 286, 76, 1],
  [784, 289, 10, 1.16],
  [825, 301, 40, 1.2],
  [838, 286, 98, 1.04],
  [805, 339, 104, 1.13],
  [847, 389, 52, 0.92],
  [828, 512, 117, 0.96],
  [786, 506, 154, 1.25],
  [743, 524, 195, 1.12],
  [687, 474, 145, 1.08],
  [578, 497, 204, 0.97],
  [528, 435, -36, 1.16],
  [540, 455, -92, 1.26],
  [531, 482, 239, 1.06],
  [539, 524, 195, 1.18],
  [574, 472, 161, 1.2],
  [601, 462, 129, 1],
  [560, 429, 48, 0.93],
];
function Shoot({ values, index }: { values: number[]; index: number }) {
  const [x, y, a, s] = values;
  const bright = index >= 19;
  return (
    <g transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`} opacity={index < 4 ? 0.28 : bright ? 1 : 0.76}>
      <path
        stroke={bright ? "#f6cb78" : "#906443"}
        strokeWidth="2.4"
        d="M0 0 Q9 -20 0 -48 M4 -13 Q11 -25 20 -26 M3 -23 Q-7 -35 -15 -32 M2 -36 L10 -42"
      />
      {[
        [0, -46, -6],
        [19, -26, 64],
        [-14, -32, -62],
        [9, -41, 42],
        [-1, -9, -63],
      ].map(([u, v, r], i) => (
        <use
          key={i}
          href="#blade"
          transform={`translate(${u} ${v}) rotate(${r + (index % 4) * 6}) scale(${0.76 + ((index + i) % 4) * 0.12})`}
          opacity={0.72 + ((index + i) % 3) * 0.14}
          fill={bright ? "url(#jade)" : index < 7 ? "url(#sage)" : "url(#pine)"}
        />
      ))}
    </g>
  );
}

export const Canopy = memo(function Canopy({ example }: { example: boolean }) {
  return (
    <g fill="none" strokeLinecap="round" pointerEvents="none">
      <defs>
        {["pine", "sage", "jade"].map((id, i) => (
          <linearGradient id={id} key={id} x2="100%" y2="30%">
            <stop stopColor={["#123c3a", "#294349", "#167264"][i]} />
            <stop offset=".58" stopColor={["#509f72", "#79988d", "#91e9ad"][i]} />
            <stop offset="1" stopColor="#12625e" />
          </linearGradient>
        ))}
        <g id="blade">
          <path d="M0 0 Q-13 -10 1 -23 Q14 -8 0 0" />
          <path d="M0 0 Q2 -10 1 -21 M1 -8 L-4 -13 M1 -11 L5 -15" stroke="#d2ffe1" strokeWidth=".65" opacity=".57" />
        </g>
        <radialGradient id="appleSkin" cx=".32" cy=".23" r=".8">
          <stop stopColor="#ffad81" />
          <stop offset=".28" stopColor="#e73622" />
          <stop offset=".78" stopColor="#820e12" />
          <stop offset="1" stopColor="#440d14" />
        </radialGradient>
        <linearGradient id="petal" x2="0" y2="1">
          <stop stopColor="#fff9dd" />
          <stop offset=".58" stopColor="#ffcbc2" />
          <stop offset="1" stopColor="#dc7174" />
        </linearGradient>
        <g id="bloom">
          {[0, 72, 144, 216, 288].map((a) => (
            <path
              key={a}
              transform={`rotate(${a})`}
              fill="url(#petal)"
              d="M0 1 Q-11 -12 -2 -13 L0 -11 Q6 -16 6 -8 Q5 -2 0 1"
            />
          ))}
          <circle r="2.7" fill="#ffc14b" />
        </g>
        <g id="apple">
          <path
            fill="url(#appleSkin)"
            stroke="#f4ad70"
            strokeWidth=".8"
            d="M0 -12 C-21 -21 -20 11 -6 15 Q0 13 6 15 C20 11 22 -22 0 -12"
          />
          <path d="M-9 -6 Q-7 -10 -4 -9" stroke="#fff6ce" strokeWidth="2.4" />
          <path d="M0 -10 Q-1 -18 6 -24" stroke="#be8744" strokeWidth="2.4" />
        </g>
      </defs>
      <g opacity=".74">
        {limbs.map(([width, d]) => (
          <Limb key={d} d={d} width={width} />
        ))}
        {shoots.slice(0, 19).map((values, index) => (
          <Shoot key={index} values={values} index={index} />
        ))}
      </g>
      <g style={{ filter: "drop-shadow(0 0 6px #ffa83188)" }}>
        <Limb gold width={13} d="M636 412 C599 381 578 428 544 462 Q516 496 536 547" />
        <Limb gold width={6} d="M583 425 Q529 463 498 405 L469 391" />
        <Limb gold width={6} d="M562 447 Q577 481 605 516" />
        <Limb gold width={5} d="M533 481 Q480 516 474 564" />
        {shoots.slice(19).map((values, i) => (
          <Shoot key={i} values={values} index={i + 19} />
        ))}
        {example && (
          <>
            {[
              [509, 411, 1],
              [570, 408, 1.2],
              [596, 393, 1.16],
              [598, 421, 0.82],
              [499, 499, 1],
              [581, 498, 0.98],
              [541, 531, 1],
              [525, 551, 0.74],
            ].map(([x, y, s]) => (
              <use key={x} href="#bloom" transform={`translate(${x} ${y}) scale(${s}) rotate(${x})`} />
            ))}
            <g style={{ filter: "drop-shadow(0 0 5px #f74839)" }}>
              <use href="#apple" x="469" y="411" />
              <use href="#apple" x="474" y="580" />
            </g>
          </>
        )}
      </g>
    </g>
  );
});
