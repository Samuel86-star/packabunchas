// Only an isolated QA build may override the submission policy.
export function hintConfig(env) {
  const qa = env.WECHAT_QA_FLOW === '1';
  const flag = (env.SHARE_FLAG || '').trim().toLowerCase();
  if (!['', '1', 'true', '0', 'false'].includes(flag)) throw new Error('Invalid SHARE_FLAG');
  const shareEnabled = !['0', 'false'].includes(flag);
  if (!qa && !shareEnabled) throw new Error('SHARE_FLAG must be enabled outside QA');
  if (!qa && env.WECHAT_REWARDED_AD_UNIT_ID) throw new Error('WECHAT_REWARDED_AD_UNIT_ID is disabled outside QA');
  if (!qa && env.WECHAT_TEST_THREE_FREE_HINTS === '1') throw new Error('WECHAT_TEST_THREE_FREE_HINTS requires QA');
  const rewardedAdUnitId = env.WECHAT_REWARDED_AD_UNIT_ID || '';
  if (rewardedAdUnitId && !/^adunit-[A-Za-z0-9_-]+$/.test(rewardedAdUnitId)) {
    throw new Error('Invalid WECHAT_REWARDED_AD_UNIT_ID');
  }
  return { shareEnabled, rewardedAdUnitId };
}

export function checkHintSettings(source, env) {
  const expected = env.WECHAT_QA_FLOW === '1' && env.WECHAT_TEST_THREE_FREE_HINTS === '1';
  const settings = source.match(/^\s*(?:playtest\/)?three_free_hints(?:\.\w+)*\s*=[^\n]*/gm) || [];
  if (settings.length !== Number(expected) || (expected && settings[0].trim() !== 'three_free_hints=true')) {
    throw new Error('Staged hint allowance does not match WECHAT_TEST_THREE_FREE_HINTS');
  }
}
