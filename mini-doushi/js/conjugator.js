/**
 * Japanese Conjugation Engine for Verbs & Adjectives
 * MiniDoushi Conjugation Logic
 */
class JapaneseConjugator {
  // Advanced grammar parent categories and their sub-form mappings
  static VERB_ADVANCED_SUBFORMS = {
    tai: ['tai', 'tai_neg', 'tai_past', 'tai_past_neg'],
    sugiru: ['sugiru', 'sugiru_masu', 'sugiru_neg', 'sugiru_past', 'sugiru_past_neg'],
    potential: ['potential', 'potential_masu', 'potential_neg', 'potential_past', 'potential_past_neg'],
    volitional: ['volitional', 'volitional_polite'],
    passive: ['passive', 'passive_masu', 'passive_neg', 'passive_past', 'passive_past_neg'],
    causative: ['causative', 'causative_masu', 'causative_neg', 'causative_past', 'causative_past_neg'],
    causative_passive: ['causative_passive', 'causative_passive_masu', 'causative_passive_neg', 'causative_passive_past', 'causative_passive_past_neg']
  };

  static ADJ_ADVANCED_SUBFORMS = {
    naru: ['naru', 'naru_masu_neg', 'naru_short_past', 'naru_short_past_neg'],
    suru: ['suru', 'suru_masu_neg', 'suru_short_past', 'suru_short_past_neg'],
    sugiru: ['adj_sugiru', 'adj_sugiru_masu', 'adj_sugiru_neg', 'adj_sugiru_past', 'adj_sugiru_past_neg'],
    sou_seems: ['sou_seems', 'sou_seems_neg'],
    sou_hear: ['sou_hear', 'sou_hear_neg']
  };

  static conjugate(wordObj, form) {
    if (!wordObj || !wordObj.reading) return '';
    const v = wordObj.reading;
    const g = wordObj.group;

    // --- 1. ADJECTIVES ---
    if (g === 'i-adj' || g === 'i-adj-irregular') {
      const isIrr = g === 'i-adj-irregular' || v === 'いい' || v.endsWith('がいい');
      const stem = isIrr ? v.slice(0, -2) + 'よ' : v.slice(0, -1);

      // Polite Forms (desu)
      if (form === 'masu') return v + 'です';
      if (form === 'masu_neg') return stem + 'くないです';
      if (form === 'masu_past') return stem + 'かったです';
      if (form === 'masu_past_neg') return stem + 'くなかったです';

      // Short Forms
      if (form === 'short') return v;
      if (form === 'nai') return stem + 'くない';
      if (form === 'ta') return stem + 'かった';
      if (form === 'past_negative' || form === 'short_past_neg') return stem + 'くなかった';

      // Connecting and Derived Forms
      if (form === 'te') return stem + 'くて';
      if (form === 'negative_te') return stem + 'くなくて';
      if (form === 'adverb') return stem + 'く';

      // 12. Naru (Become)
      if (form === 'naru') return stem + 'くなりました';
      if (form === 'naru_masu_neg') return stem + 'くなりませんでした';
      if (form === 'naru_short_past') return stem + 'くなった';
      if (form === 'naru_short_past_neg') return stem + 'くならなかった';

      // 13. Suru (Make/Render)
      if (form === 'suru') return stem + 'くします';
      if (form === 'suru_masu_neg') return stem + 'くしません';
      if (form === 'suru_short_past') return stem + 'くした';
      if (form === 'suru_short_past_neg') return stem + 'くしなかった';

      // 14. Sugiru (Too much)
      if (form === 'sugiru' || form === 'adj_sugiru') return stem + 'すぎる';
      if (form === 'adj_sugiru_masu') return stem + 'すぎます';
      if (form === 'adj_sugiru_neg') return stem + 'すぎない';
      if (form === 'adj_sugiru_past') return stem + 'すぎた';
      if (form === 'adj_sugiru_past_neg') return stem + 'すぎなかった';

      // 15. Sou seems (Looks like)
      if (form === 'sou_seems') return isIrr ? 'よさそうです' : stem + 'そうです';
      if (form === 'sou_seems_neg') return isIrr ? 'よくなさそうです' : stem + 'くなさそうです';

      // 16. Sou hear (I hear that)
      if (form === 'sou_hear') return v + 'そうです';
      if (form === 'sou_hear_neg') return stem + 'くないそうです';
    }

    if (g === 'na-adj') {
      const map = {
        masu: 'です',
        masu_neg: 'じゃないです',
        masu_past: 'でした',
        masu_past_neg: 'じゃなかったです',
        short: 'だ',
        nai: 'じゃない',
        ta: 'だった',
        past_negative: 'じゃなかった',
        short_past_neg: 'じゃなかった',
        te: 'で',
        negative_te: 'じゃなくて',
        adverb: 'に',
        naru: 'になりました',
        naru_masu_neg: 'になりませんでした',
        naru_short_past: 'になった',
        naru_short_past_neg: 'にならなかった',
        suru: 'にします',
        suru_masu_neg: 'にしません',
        suru_short_past: 'にした',
        suru_short_past_neg: 'にしなかった',
        sugiru: 'すぎる',
        adj_sugiru: 'すぎる',
        adj_sugiru_masu: 'すぎます',
        adj_sugiru_neg: 'すぎない',
        adj_sugiru_past: 'すぎた',
        adj_sugiru_past_neg: 'すぎなかった',
        sou_seems: 'そうです',
        sou_seems_neg: 'じゃなさそうです',
        sou_hear: 'だそうです',
        sou_hear_neg: 'じゃないそうです'
      };
      return v + (map[form] || '');
    }

    // --- 2. VERBS ---
    if (form === 'short') return v;

    const shift = {
      i: {'う':'い','つ':'ち','る':'り','む':'み','ぶ':'び','ぬ':'に','く':'き','ぐ':'ぎ','す':'し'},
      a: {'う':'わ','つ':'た','る':'ら','む':'ま','ぶ':'ば','ぬ':'な','く':'か','ぐ':'が','す':'さ'},
      e: {'う':'え','つ':'て','る':'れ','む':'め','ぶ':'べ','ぬ':'ね','く':'け','ぐ':'げ','す':'せ'},
      o: {'う':'お','つ':'と','る':'ろ','む':'も','ぶ':'ぼ','ぬ':'の','く':'こ','ぐ':'ご','す':'そ'}
    };

    const isSuru = g === 'irregular-suru' || v.endsWith('する');
    const isKuru = g === 'irregular-kuru' || v.endsWith('くる');
    const isIchi = g === 'ichidan';
    const last = v.slice(-1), stem = v.slice(0, -1), base2 = v.slice(0, -2);
    const honorifics = ['いらっしゃる', 'おっしゃる', 'なさる', 'くだされる', 'くださる', 'ござる'];

    // Stems
    const iStem = isSuru ? base2 + 'し' : isKuru ? base2 + 'き' : isIchi ? stem : stem + (shift.i[last] || '');
    const aStem = isSuru ? base2 + 'さ' : isKuru ? base2 + 'こ' : isIchi ? stem : stem + (shift.a[last] || '');
    const eStem = isSuru ? base2 + 'でき' : isKuru ? base2 + 'こら' : isIchi ? stem : stem + (shift.e[last] || '');

    // Polite Forms (-masu)

    if (form === 'masu' || form === 'masu_neg' || form === 'masu_past' || form === 'masu_past_neg') {
      let mStem = stem + (shift.i[last] || '');
      if (honorifics.includes(v)) mStem = v.slice(0, -1) + 'い';
      else if (isSuru) mStem = base2 + 'し';
      else if (isKuru) mStem = base2 + 'き';
      else if (isIchi) mStem = stem;

      if (form === 'masu') return mStem + 'ます';
      if (form === 'masu_neg') return mStem + 'ません';
      if (form === 'masu_past') return mStem + 'ました';
      if (form === 'masu_past_neg') return mStem + 'ませんでした';
    }

    // Plain Negative (-nai / -nakatta)
    if (form === 'nai' || form === 'short_past_neg') {
      const tail = form === 'nai' ? 'ない' : 'なかった';
      if (v === 'ある') return tail;
      return isSuru ? base2 + 'し' + tail : isKuru ? base2 + 'こ' + tail : isIchi ? stem + tail : stem + (shift.a[last]||'') + tail;
    }

    // Te / Ta / Kudasai
    if (form === 'te' || form === 'ta' || form === 'kudasai') {
      const isTe = form === 'te' || form === 'kudasai';
      const ext = form === 'kudasai' ? 'ください' : '';
      let res = '';
      if (isSuru) res = base2 + (isTe ? 'して' : 'した');
      else if (isKuru) res = base2 + (isTe ? 'きて' : 'きた');
      else if (isIchi) res = stem + (isTe ? 'て' : 'た');
      else if (v === 'いく' || v === '行く' || v.endsWith('いく') || v.endsWith('行く')) res = base2 + (isTe ? 'いって' : 'いった');
      else {
        if (['う','つ','る'].includes(last)) res = stem + (isTe ? 'って' : 'った');
        else if (['む','ぶ','ぬ'].includes(last)) res = stem + (isTe ? 'んで' : 'んだ');
        else if (last === 'く') res = stem + (isTe ? 'いて' : 'いた');
        else if (last === 'ぐ') res = stem + (isTe ? 'いで' : 'いだ');
        else if (last === 'す') res = stem + (isTe ? 'して' : 'した');
      }
      return res + ext;
    }

    if (form === 'negative_te') return (v === 'ある') ? 'なくて' : isSuru ? base2 + 'しなくて' : isKuru ? base2 + 'こなくて' : isIchi ? stem + 'なくて' : stem + (shift.a[last]||'') + 'なくて';

    // 12. Desire (-tai)
    if (form === 'tai') return iStem + 'たい';
    if (form === 'tai_neg') return iStem + 'たくない';
    if (form === 'tai_past') return iStem + 'たかった';
    if (form === 'tai_past_neg') return iStem + 'たくなかった';

    // 13. Excessive (-sugiru)
    if (form === 'sugiru') return iStem + 'すぎる';
    if (form === 'sugiru_masu') return iStem + 'すぎます';
    if (form === 'sugiru_neg') return iStem + 'すぎない';
    if (form === 'sugiru_past') return iStem + 'すぎた';
    if (form === 'sugiru_past_neg') return iStem + 'すぎなかった';

    // 14. Potential Form (Can do)
    const potStem = isSuru ? base2 + 'できる' : isKuru ? base2 + 'こられる' : isIchi ? stem + 'られる' : eStem + 'る';
    const potBase = potStem.slice(0, -1);
    if (form === 'potential') return potStem;
    if (form === 'potential_masu') return potBase + 'ます';
    if (form === 'potential_neg') return potBase + 'ない';
    if (form === 'potential_past') return potBase + 'た';
    if (form === 'potential_past_neg') return potBase + 'なかった';

    // 15. Volitional Form (Let's do)
    if (form === 'volitional') return isSuru ? base2 + 'しよう' : isKuru ? base2 + 'こよう' : isIchi ? stem + 'よう' : stem + (shift.o[last]||'') + 'う';
    if (form === 'volitional_polite') return iStem + 'ましょう';

    // 16. Passive Form
    const pasStem = isSuru ? base2 + 'される' : isKuru ? base2 + 'こられる' : isIchi ? stem + 'られる' : aStem + 'れる';
    const pasBase = pasStem.slice(0, -1);
    if (form === 'passive') return pasStem;
    if (form === 'passive_masu') return pasBase + 'ます';
    if (form === 'passive_neg') return pasBase + 'ない';
    if (form === 'passive_past') return pasBase + 'た';
    if (form === 'passive_past_neg') return pasBase + 'なかった';

    // 17. Causative Form
    const cauStem = isSuru ? base2 + 'させる' : isKuru ? base2 + 'こさせる' : isIchi ? stem + 'させる' : aStem + 'せる';
    const cauBase = cauStem.slice(0, -1);
    if (form === 'causative') return cauStem;
    if (form === 'causative_masu') return cauBase + 'ます';
    if (form === 'causative_neg') return cauBase + 'ない';
    if (form === 'causative_past') return cauBase + 'た';
    if (form === 'causative_past_neg') return cauBase + 'なかった';

    // 18. Causative-Passive Form
    let cpStem = '';
    if (isSuru) cpStem = base2 + 'させられる';
    else if (isKuru) cpStem = base2 + 'こさせられる';
    else if (isIchi) cpStem = stem + 'させられる';
    else if (last === 'す') cpStem = stem + 'させられる';
    else cpStem = stem + (shift.a[last]||'') + 'される';

    const cpBase = cpStem.slice(0, -1);
    if (form === 'causative_passive') return cpStem;
    if (form === 'causative_passive_masu') return cpBase + 'ます';
    if (form === 'causative_passive_neg') return cpBase + 'ない';
    if (form === 'causative_passive_past') return cpBase + 'た';
    if (form === 'causative_passive_past_neg') return cpBase + 'なかった';

    return v;
  }
}