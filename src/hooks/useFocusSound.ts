import { useCallback, useEffect, useState } from "react";
import { getSetting, setSetting } from "@/lib/db";
import { playFocusSound, type FocusSoundId } from "@/lib/focusSound";

const SOUND_KEY = "focus.sound";

/** Background sound that plays while the Focus Timer runs. */
export function useFocusSound(running: boolean) {
  const [sound, setSound] = useState<FocusSoundId>("off");
  useEffect(() => {
    void getSetting<FocusSoundId>(SOUND_KEY, "off").then(setSound);
  }, []);
  useEffect(
    () => (running ? playFocusSound(sound) : undefined),
    [running, sound],
  );
  const choose = useCallback((next: FocusSoundId) => {
    setSound(next);
    void setSetting(SOUND_KEY, next);
  }, []);
  return { sound, choose };
}
