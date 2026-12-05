export function hintConfig(env) {
  const rewardedAdUnitId = env.WECHAT_REWARDED_AD_UNIT_ID || '';
  if (rewardedAdUnitId && !/^adunit-[A-Za-z0-9_-]+$/.test(rewardedAdUnitId)) {
    throw new Error('Invalid WECHAT_REWARDED_AD_UNIT_ID');
  }
  return {
    shareEnabled: ['1', 'true'].includes((env.SHARE_FLAG || '').trim().toLowerCase()),
    rewardedAdUnitId,
  };
}
