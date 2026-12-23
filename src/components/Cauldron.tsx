import React, { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';
import Svg, {
  ClipPath,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import {
  CAULDRON_CX,
  CauldronSim,
  POT_BODY,
  POT_CLEF,
  POT_LINES,
} from '../cauldron';
import { TREBLE_CLEF } from '../glyphs';
import { useTheme } from '../theme';

interface Props {
  sim: CauldronSim;
  height: number; // of the pot and the room its brew needs above it, in pixels
}

// The part of the cauldron's coordinates that takes up space in the layout.
const TOP = 20; // clears the brew at its highest
const BOTTOM = 252;
const WIDTH = 240;
// The part that is drawn. It reaches well above and beside the pot, over
// whatever is there, because Android clips an SVG to its own bounds.
const NOTE_HEIGHT = 30; // of a falling note, stem included
const AREA = { x: -45, y: -205, width: 330, height: 205 + BOTTOM };

// Width over height of a cauldron in the layout.
export const CAULDRON_ASPECT = WIDTH / (BOTTOM - TOP);

// Pixels per unit for a cauldron of the given height.
const scaleFor = (height: number) => height / (BOTTOM - TOP);

// Where in the cauldron's coordinates a point on the screen is, given in pixels
// from the top centre of a cauldron of this height. Kept inside the drawn area.
export function toCauldron(dx: number, dy: number, height: number) {
  const k = scaleFor(height);
  return {
    x: CAULDRON_CX + dx / k,
    y: Math.max(AREA.y + NOTE_HEIGHT, TOP + dy / k),
  };
}

// Drawing is the costly part on a phone, so it is held to 30 frames a second
// there, and to a slow flicker everywhere while only the fire is moving.
const BUSY_MS = Platform.OS === 'web' ? 0 : 1000 / 30;
const CALM_MS = 1000 / 15;

export default function Cauldron({ sim, height }: Props) {
  const theme = useTheme();
  const [frame, setFrame] = useState(() => sim.frame());
  // Unknown until the system has answered; nothing moves before then.
  const [reduceMotion, setReduceMotion] = useState<boolean | null>(null);

  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().then((on) => {
      if (live) setReduceMotion(on);
    });
    const sub = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduceMotion
    );
    return () => {
      live = false;
      sub?.remove();
    };
  }, []);

  useEffect(() => {
    if (reduceMotion === null) return;
    if (reduceMotion) {
      const still = () => {
        sim.skipAhead();
        setFrame(sim.frame());
      };
      still();
      // The playback only nudges the pot, which is movement and nothing else.
      sim.onEvent = (e) => {
        if (e.kind !== 'beat') still();
      };
      return () => {
        sim.onEvent = null;
      };
    }
    let raf = 0;
    let last = performance.now();
    let drawn = 0;
    const tick = (now: number) => {
      sim.advance(Math.max(0, now - last) / 1000);
      last = now;
      // The slack keeps a 60 Hz display from missing every other slot.
      if (now - drawn >= (sim.busy ? BUSY_MS : CALM_MS) - 4) {
        drawn = now;
        setFrame(sim.frame());
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [sim, reduceMotion]);

  const k = scaleFor(height);
  // What is thrown clear of the pot has to show against the screen itself.
  const air = theme.dark ? '#8c9f69' : '#76895a';
  const steam = theme.dark ? '#aab5a8' : '#7f8f84';

  // The parts that never change are kept out of the per-frame render.
  const still = useMemo(
    () => ({
      defs: (
        <Defs>
          <LinearGradient id="cauldronIron" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#1d2823" />
            <Stop offset="0.24" stopColor="#35433c" />
            <Stop offset="0.55" stopColor="#29342f" />
            <Stop offset="1" stopColor="#1b2420" />
          </LinearGradient>
          <LinearGradient id="cauldronInside" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#1b2621" />
            <Stop offset="1" stopColor="#070b09" />
          </LinearGradient>
          <RadialGradient id="cauldronGlow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#8c9f69" stopOpacity="0.2" />
            <Stop offset="1" stopColor="#8c9f69" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="cauldronUnderlight" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#a56a47" stopOpacity="0.7" />
            <Stop offset="1" stopColor="#7d4635" stopOpacity="0" />
          </RadialGradient>
          <ClipPath id="cauldronMouth">
            <Ellipse cx={120} cy={83} rx={76} ry={20} />
          </ClipPath>
          <ClipPath id="cauldronBody">
            <Path d={POT_BODY} />
          </ClipPath>
        </Defs>
      ),
      backLog: (
        <Path
          d="M76 233L160 240"
          stroke="#3d322b"
          strokeWidth={10}
          strokeLinecap="round"
        />
      ),
      frontLog: (
        <Path
          d="M80 240L164 233"
          stroke="#51433a"
          strokeWidth={10}
          strokeLinecap="round"
        />
      ),
      iron: (
        <G>
          <Path
            d="M64 176L55 232Q54 239 61 239H66Q71 239 73 233L90 196ZM176 176L185 232Q186 239 179 239H174Q169 239 167 233L150 196Z"
            fill="#1a231f"
          />
          <Ellipse
            cx={29}
            cy={112}
            rx={8}
            ry={11}
            fill="none"
            stroke="#33433b"
            strokeWidth={6}
          />
          <Ellipse
            cx={211}
            cy={112}
            rx={8}
            ry={11}
            fill="none"
            stroke="#33433b"
            strokeWidth={6}
          />
          <Path d={POT_BODY} fill="url(#cauldronIron)" />
        </G>
      ),
      engraving: (
        <G>
          <Path
            d="M33 118C27 140 31 164 46 183"
            fill="none"
            stroke="#52635a"
            strokeWidth={4}
            strokeLinecap="round"
            opacity={0.7}
          />
          {POT_LINES.map((line) => (
            <Path
              key={line.d}
              d={line.d}
              fill="none"
              stroke="#141c18"
              strokeWidth={2}
            />
          ))}
        </G>
      ),
      clef: (
        <Path d={TREBLE_CLEF.path} transform={CLEF_TRANSFORM} fill="#141c18" />
      ),
      lip: (
        <G>
          <Ellipse cx={120} cy={90} rx={89} ry={24} fill="#18211d" />
          <Ellipse cx={120} cy={84} rx={89} ry={24} fill="#36443d" />
          <Path
            d="M31 84A89 24 0 0 1 209 84"
            fill="none"
            stroke="#52635a"
            strokeWidth={1.6}
          />
          <Ellipse
            cx={120}
            cy={83}
            rx={76}
            ry={20}
            fill="url(#cauldronInside)"
          />
        </G>
      ),
    }),
    []
  );

  const f = frame;
  return (
    // Decorative: the streak and the banner say the same in words.
    <View
      style={{ width: WIDTH * k, height, pointerEvents: 'none' }}
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <View
        style={[
          styles.area,
          { left: AREA.x * k, top: (AREA.y - TOP) * k },
        ]}
      >
        <Svg
          width={AREA.width * k}
          height={AREA.height * k}
          viewBox={`${AREA.x} ${AREA.y} ${AREA.width} ${AREA.height}`}
        >
          {still.defs}
          <Ellipse
            cx={120}
            cy={70}
            rx={135}
            ry={80}
            fill="url(#cauldronGlow)"
            opacity={f.glow}
          />
          <G transform="translate(0 2)">
            <Shape d={f.puddle} fill="#66764e" />
          </G>
          <Shape d={f.puddle} fill={air} />
          {still.backLog}
          <Shape d={f.flames[0]} fill="#7d4635" />
          <Shape d={f.flames[1]} fill="#a56a47" />
          <Shape d={f.flames[2]} fill="#c9a573" />
          {still.frontLog}
          <Shape d={f.embers} fill="#b98a5e" />

          <G transform={f.pot}>
            {still.iron}
            <G clipPath="url(#cauldronBody)">
              <Ellipse
                cx={120}
                cy={222}
                rx={96}
                ry={50}
                fill="url(#cauldronUnderlight)"
                opacity={f.underlight}
              />
              {still.engraving}
              {POT_LINES.map((line, i) => (
                <LitLine key={line.d} {...line} amount={f.lit[i]} />
              ))}
            </G>
            {still.clef}
            {f.clef > 0 && (
              <Path
                d={TREBLE_CLEF.path}
                transform={CLEF_TRANSFORM}
                fill="#b4c295"
                stroke="#9fb27c"
                strokeWidth={40}
                strokeOpacity={0.12}
                opacity={f.clef}
              />
            )}
            {still.lip}
            <G clipPath="url(#cauldronMouth)">
              <Shape d={f.surfaceEdge} fill="#2b4038" />
              <Shape d={f.surface} fill={f.brew} />
              <Shape
                d={f.rings}
                stroke="#c3cfaa"
                strokeWidth={1.8}
                strokeOpacity={0.75}
              />
              <Shape d={f.bubbles} fill="#b9c69c" />
            </G>
            <Shape d={f.dome} fill="#8c9f69" />
            <Shape d={f.domeShade} fill="#76885a" />
            <Shape d={f.domeBubbles} fill="#b4c295" />
            <Shape
              d={f.domeShine}
              stroke="#c3cfaa"
              strokeWidth={3}
              strokeOpacity={0.7}
              strokeLinecap="round"
            />
            <Shape d={f.pourEdge} fill="#5c6b48" />
            <Shape d={f.pour} fill="#8c9f69" />
            <Shape
              d={f.pourShine}
              stroke="#c3cfaa"
              strokeWidth={2}
              strokeOpacity={0.6}
              strokeLinecap="round"
            />
            <Shape d={f.froth} fill="#b9c69c" />
          </G>

          <Shape d={f.smoke} fill="#93a397" opacity={0.5} />
          <Shape d={f.steam} fill={steam} opacity={0.38} />
          <Shape d={f.drops} fill="#8c9f69" stroke={air} strokeWidth={1.2} />
          <Shape
            d={f.notes}
            fill={air}
            stroke={air}
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
        </Svg>
      </View>
    </View>
  );
}

const CLEF_TRANSFORM = `translate(${POT_CLEF.x} ${POT_CLEF.y}) rotate(4) scale(${POT_CLEF.scale})`;

// A path that may be empty, in which case there is nothing to draw.
function Shape({
  fill = 'none',
  ...props
}: React.ComponentProps<typeof Path>) {
  return props.d ? <Path fill={fill} {...props} /> : null;
}

// One staff line, lit from its left end up to `amount` of its length.
const LitLine = React.memo(function LitLine({
  d,
  length,
  amount,
}: {
  d: string;
  length: number;
  amount: number;
}) {
  if (amount <= 0) return null;
  const line = {
    d,
    fill: 'none',
    strokeDasharray: [length, length * 2],
    strokeDashoffset: length * (1 - amount),
  };
  return (
    <G>
      <Path {...line} stroke="#9fb27c" strokeWidth={6} strokeOpacity={0.1} />
      <Path {...line} stroke="#a6b886" strokeWidth={2.2} />
    </G>
  );
});

const styles = StyleSheet.create({
  area: {
    position: 'absolute',
  },
});
