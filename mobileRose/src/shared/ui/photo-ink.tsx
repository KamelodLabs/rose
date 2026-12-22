import { useRef, useState } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';
import type { Mark } from '@/shared/workspace/model';
type Point = Mark['points'][number];
type Size = { width: number; height: number };
type Props = { frame: Size; ratio: number; marks: Mark[]; draw?: (line: Point[]) => void };
export function PhotoInk({ frame, ratio, marks, draw }: Props) {
  const [line, render] = useState<Point[]>([]);
  const stroke = useRef<Point[]>([]);
  function set(points: Point[]) {
    stroke.current = points;
    render(points);
  }
  function append(point: Point) {
    const last = stroke.current.at(-1);
    if (
      !last ||
      stroke.current.length >= 512 ||
      Math.hypot(point[0] - last[0], point[1] - last[1]) < 20
    )
      return;
    set([...stroke.current, point]);
  }

  const width = Math.min(frame.width, frame.height * ratio);
  const height = width / ratio;
  function at(event: GestureResponderEvent): Point {
    const clamp = (n: number) => Math.round(Math.min(1, Math.max(n, 0)) * 10000);
    return [
      clamp(event.nativeEvent.locationX / width),
      clamp(event.nativeEvent.locationY / height),
    ];
  }
  const paths = marks.map((m) => m.points);
  if (line.length) paths.push(line);
  return (
    <View
      style={{
        position: 'absolute',
        width,
        height,
        left: (frame.width - width) / 2,
        top: (frame.height - height) / 2,
      }}
      pointerEvents={draw ? 'box-only' : 'none'}
      onStartShouldSetResponder={() => !!draw}
      onResponderGrant={(e) => set([at(e)])}
      onResponderMove={(e) => {
        const point = at(e);
        append(point);
      }}
      onResponderTerminationRequest={() => false}
      onResponderTerminate={() => set([])}
      onResponderRelease={() => {
        if (stroke.current.length) draw?.(stroke.current);
        set([]);
      }}
    >
      <Svg width={width} height={height} viewBox={'0 0 ' + 10000 * ratio + ' 10000'}>
        {paths.flatMap((path, i) =>
          ['#171717', '#ffcc20'].map((stroke, j) => {
            const style = { stroke, strokeWidth: j ? 50 : 90, fill: 'none' };
            return path.length === 1 ? (
              <Circle
                key={i + stroke}
                {...style}
                cx={path[0]![0] * ratio}
                cy={path[0]![1]}
                r={300}
              />
            ) : (
              <Polyline
                key={i + stroke}
                {...style}
                strokeLinecap="round"
                strokeLinejoin="round"
                points={path.map(([x, y]) => [x * ratio, y].join(',')).join(' ')}
              />
            );
          }),
        )}
      </Svg>
    </View>
  );
}
