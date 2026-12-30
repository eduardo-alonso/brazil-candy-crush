import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { saveAccount, type Account } from '@/account/account';
import { prepareGoogle, signIn } from '@/account/google';
import { useTexts } from '@/i18n';
import { Balloon, useBalloon } from './balloon';
import { SMALL_FONT } from './game/palette';
import { PressScale } from './window';

type Props = {
  width: number;
  height: number;
  style?: StyleProp<ViewStyle>;
};

/** Connects the Google account of the player. If it can not, a balloon says why. */
export function GoogleButton({ width, height, style }: Props) {
  const texts = useTexts();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useBalloon<string>();
  useEffect(prepareGoogle, []);

  const connect = async () => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    const answer = await signIn();
    setBusy(false);
    if (answer.type === 'done') saveAccount(answer.account);
    if (answer.type === 'setup') setProblem(texts.signInSetup);
    if (answer.type === 'unavailable') setProblem(texts.signInUnavailable);
    if (answer.type === 'failed') setProblem(texts.signInFailed);
  };

  const balloon = Math.min(width, 290);
  return (
    <View style={[{ width, height }, style]}>
      <PressScale onPress={connect} label={texts.signIn} style={{ width, height }}>
        <View style={[styles.pill, { borderRadius: height / 2, opacity: busy ? 0.7 : 1 }]}>
          <Image
            source={require('@/assets/images/game/google.webp')}
            style={{ width: height * 0.5, height: height * 0.5 }}
          />
          <Text
            allowFontScaling={false}
            numberOfLines={1}
            style={[styles.text, { fontSize: Math.min(height * 0.38, width * 0.068), marginLeft: height * 0.24 }]}>
            {texts.signIn}
          </Text>
        </View>
      </PressScale>
      {problem && (
        <Balloon
          key={problem}
          text={problem}
          x={width / 2}
          bottom={height}
          width={balloon}
          from={0}
          to={width}
          fontSize={balloon * 0.062}
        />
      )}
    </View>
  );
}

/** The connected account: its photo and name. */
export function AccountTag({ account, width, height, style }: Props & { account: Account }) {
  return (
    <View style={[{ width, height }, styles.center, style]}>
      <View style={[styles.tag, { height, borderRadius: height / 2, padding: height * 0.1, maxWidth: width }]}>
        <AccountPhoto account={account} size={height * 0.8} />
        <Text
          allowFontScaling={false}
          numberOfLines={1}
          style={[styles.text, { fontSize: height * 0.38, marginHorizontal: height * 0.24 }]}>
          {account.name}
        </Text>
      </View>
    </View>
  );
}

/** The photo in a circle, over the first letter of the name for who has none. */
export function AccountPhoto({ account: { name, photo }, size }: { account: Account; size: number }) {
  return (
    <View style={[styles.photo, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text allowFontScaling={false} style={[styles.letter, { fontSize: size * 0.52 }]}>
        {[...name][0]?.toLocaleUpperCase()}
      </Text>
      {photo && <Image source={photo} style={StyleSheet.absoluteFill} contentFit="cover" />}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
  },
  pill: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    boxShadow: '0 3px 7px rgba(40, 50, 0, 0.4)',
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    boxShadow: '0 3px 7px rgba(40, 50, 0, 0.4)',
  },
  text: {
    flexShrink: 1,
    fontFamily: SMALL_FONT,
    includeFontPadding: false,
    color: '#3C4043',
  },
  photo: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: '#C8102A',
  },
  letter: {
    fontFamily: SMALL_FONT,
    includeFontPadding: false,
    color: '#FFFFFF',
  },
});
