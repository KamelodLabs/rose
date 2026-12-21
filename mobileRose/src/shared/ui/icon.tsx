import { Image } from 'expo-image';

const icons = {
  search: require('../assets/icons/search.svg'),
  camera: require('../assets/icons/camera.svg'),
  mic: require('../assets/icons/mic.svg'),
  slab: require('../assets/icons/slab.svg'),
  dashboard: require('../assets/icons/dashboard.svg'),
  layers: require('../assets/icons/layers.svg'),
  workflow: require('../assets/icons/workflow.svg'),
  folder: require('../assets/icons/folder.svg'),
  'chart-line': require('../assets/icons/chart-line.svg'),
  'alert-triangle': require('../assets/icons/alert-triangle.svg'),
  info: require('../assets/icons/info.svg'),
  clock: require('../assets/icons/clock.svg'),
  plus: require('../assets/icons/plus.svg'),
  image: require('../assets/icons/image.svg'),
  'arrow-right': require('../assets/icons/arrow-right.svg'),
  'circle-check': require('../assets/icons/circle-check.svg'),
  'shield-check': require('../assets/icons/shield-check.svg'),
  'wifi-off': require('../assets/icons/wifi-off.svg'),
  upload: require('../assets/icons/upload.svg'),
  'file-text': require('../assets/icons/file-text.svg'),
} as const;

export type IconName = keyof typeof icons;

type IconProps = {
  name: IconName;
  size?: number;
  color: string;
};

export function Icon({ name, size = 20, color }: IconProps) {
  return (
    <Image
      source={icons[name]}
      style={{ width: size, height: size }}
      tintColor={color}
      contentFit="contain"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
