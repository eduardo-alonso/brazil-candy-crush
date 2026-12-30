import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { forgetAccount, useAccount } from '@/account/account';
import { signOut } from '@/account/google';
import { getHintsOn, saveHintsOn } from '@/game/settings';
import { LANGUAGES, setLanguage, useLanguage, useTexts } from '@/i18n';
import { GAME_FONT } from '../game/palette';
import { PanelNumber } from '../game/top-panel';
import { AccountPhoto, GoogleButton } from '../google-button';
import { Choice, place, Window, WINDOW_WIDTH, type Box } from '../window';

// All in units of the window.
const HEIGHT = 980;
export const SETTINGS_RATIO = WINDOW_WIDTH / HEIGHT;
const LANGUAGE: Box = [80, 180, 840, 76];
const LANGUAGE_BUTTON = { lefts: [80, 510], top: 266, width: 410, height: 124 };
const HINTS: Box = [80, 440, 400, 112];
const HINTS_BUTTON: Box = [510, 440, 410, 112];
const PHOTO: Box = [80, 606, 124, 124];
const NAME: Box = [226, 606, 300, 124];
const SIGN_OUT: Box = [550, 616, 370, 104];
const SIGN_IN: Box = [110, 606, 780, 124];
const HOME: Box = [130, 786, 740, 116];

type Props = {
  width: number;
  /** How far up the window starts to fall from. */
  drop: number;
  onHome: () => void;
  onClose: () => void;
};

/** What the player can choose: the language, the hints and the Google account. */
export function SettingsPanel({ width, drop, onHome, onClose }: Props) {
  const texts = useTexts();
  const language = useLanguage();
  const account = useAccount();
  const [hintsOn, setHintsOn] = useState(getHintsOn);
  const unit = width / WINDOW_WIDTH;

  return (
    <Window
      title={texts.settings}
      width={width}
      height={HEIGHT}
      drop={drop}
      label={texts.settings}
      onClose={onClose}>
      {(close) => (
        <>
          <PanelNumber value={texts.language} box={LANGUAGE} size={56} unit={unit} style={styles.text} />
          {LANGUAGES.map(([code, name], i) => (
            <Choice
              key={code}
              label={name}
              box={[LANGUAGE_BUTTON.lefts[i], LANGUAGE_BUTTON.top, LANGUAGE_BUTTON.width, LANGUAGE_BUTTON.height]}
              unit={unit}
              size={56}
              look={code === language ? 'red' : 'plain'}
              checked={code === language}
              onPress={() => setLanguage(code)}
            />
          ))}

          <PanelNumber value={texts.hints} box={HINTS} size={56} unit={unit} style={styles.text} />
          <Choice
            label={hintsOn ? texts.on : texts.off}
            hint={texts.hints}
            box={HINTS_BUTTON}
            unit={unit}
            size={52}
            look={hintsOn ? 'green' : 'plain'}
            checked={hintsOn}
            onPress={() => {
              setHintsOn(!hintsOn);
              saveHintsOn(!hintsOn);
            }}
          />

          {account ? (
            <>
              <View style={place(PHOTO, unit)}>
                <AccountPhoto account={account} size={PHOTO[2] * unit} />
              </View>
              <View style={[place(NAME, unit), styles.name]}>
                <Text
                  allowFontScaling={false}
                  numberOfLines={2}
                  style={[styles.text, { fontSize: 40 * unit, lineHeight: 52 * unit }]}>
                  {account.name}
                </Text>
              </View>
              <Choice
                label={texts.signOut}
                box={SIGN_OUT}
                unit={unit}
                size={42}
                look="plain"
                onPress={() => {
                  forgetAccount();
                  signOut();
                }}
              />
            </>
          ) : (
            <GoogleButton width={SIGN_IN[2] * unit} height={SIGN_IN[3] * unit} style={place(SIGN_IN, unit)} />
          )}

          <Choice
            label={texts.homeScreen}
            box={HOME}
            unit={unit}
            size={56}
            look="red"
            onPress={() => close(onHome)}
          />
        </>
      )}
    </Window>
  );
}

const styles = StyleSheet.create({
  text: {
    fontFamily: GAME_FONT,
    includeFontPadding: false,
    // The slanted letters lean out of their box, and phones would cut them.
    paddingRight: 4,
    color: '#870A14',
  },
  name: {
    justifyContent: 'center',
  },
});
