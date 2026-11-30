// 상황 기반 퀴즈 은행. make(s)가 현재 상태를 읽어 문제를 만든다. 선택지는 출제 시 섞는다.
const f1 = x => x.toFixed(1);
const PC_QUIZZES = [
  { id: 'rt1', concept: 'R_t', level: 1, trigger: 'rt', minDay: 2,
    make: s => ({
      state: [`R_t = ${s.rt.toFixed(2)}`, `신규 감염자 ${Math.round(s.newInf)}명/일`, `현재 감염자 ${Math.round(s.history.at(-1).inf)}명`],
      q: `현재 R_t가 ${s.rt.toFixed(2)}입니다. 이것은 무엇을 뜻할까요?`,
      options: [
        [`감염자 1명이 평균 ${f1(s.rt)}명을 추가로 감염시켜 유행이 커진다`, 1],
        [`시민의 ${f1(s.rt)}%가 이미 감염되었다`, 0],
        [`감염자의 ${f1(s.rt)}%가 사망한다`, 0],
        ['유행이 줄어들고 있다', 0]],
      hint: 'R_t는 "감염자 한 명이 평균 몇 명을 감염시키는가"이고, 기준선은 1입니다.',
      why: 'R_t가 1보다 크면 새로 감염되는 사람이 회복하는 사람보다 많아 유행이 커집니다.',
      link: `R_t ${s.rt.toFixed(2)}이면 감염자가 매 세대 약 ${f1(s.rt)}배로 늘어납니다.`,
      next: 'R_t가 1보다 크면 접촉·전파 확률·전파 기간 중 무엇이든 줄여 1 아래로 내려야 합니다.',
    }),
    reward: { budget: 60, trust: 3, hint: 1 }, penalty: { budget: -30, trust: -3 } },

  { id: 'flat', concept: '유행곡선 평탄화', level: 2, trigger: 'rt', minDay: 4,
    make: s => ({
      state: [`R_t = ${s.rt.toFixed(2)}`, `입원자 ${Math.round(s.c.H)} / 병상 ${pcCap(s)}`, '신규 감염자 증가 중'],
      q: '유행곡선을 평탄화하기 위한 가장 적절한 대응은 무엇일까요?',
      options: [
        ['감염 확산 속도를 늦추어 같은 시점의 환자 수를 줄인다', 1],
        ['전체 감염자 수를 지금 당장 0으로 만든다', 0],
        ['환자가 늘어나는 것을 지켜보며 병상 수는 그대로 둔다', 0],
        ['검사를 중단해 확진자 숫자가 보이지 않게 한다', 0]],
      hint: '평탄화의 핵심은 "한꺼번에 몰리지 않게" 환자 발생 속도를 늦추는 것입니다.',
      why: '총 감염자가 같더라도 천천히 퍼지면 정점이 낮아져 병상 용량 안에서 치료할 수 있습니다.',
      link: `R_t ${s.rt.toFixed(2)}로 유행이 커지는 중이라 입원자가 병상의 ${Math.round(s.c.H / pcCap(s) * 100)}%에서 더 오를 수 있습니다.`,
      next: '입원자가 병상에 가까워지면 확산 속도를 늦추는 정책을 먼저 쓰세요.',
    }),
    reward: { budget: 100, trust: 5, buff: { days: 3, bonus: 0.1 } },
    penalty: { budget: -50, trust: -5, inf: { days: 1, mult: 1.1 } } },

  { id: 'e2', concept: '증상 전 전파', level: 2, trigger: 'e2', minDay: 2,
    make: s => ({
      state: [`E2 ${Math.round(s.c.E2)}명`, `증상자(I1+I2) ${Math.round(s.c.I1 + s.c.I2)}명`, '신규 감염자가 빠르게 증가'],
      q: '증상자보다 신규 감염자가 빠르게 늘고 있습니다. 이 상황이 의미하는 것은?',
      options: [
        ['증상이 나타나기 전에도 전파가 일어나고 있을 가능성이 있다', 1],
        ['감염병이 더 이상 전파되지 않는다', 0],
        ['증상자만 격리하면 충분하다는 뜻이다', 0],
        ['병원이 환자를 제대로 세지 못하고 있을 뿐이다', 0]],
      hint: '증상이 없는 E2 단계가 많다는 점을 떠올려 보세요.',
      why: '증상 전 감염자는 본인도 모른 채 활동하며 전파하므로 증상자 수는 실제 확산보다 늦게 나타납니다.',
      link: `E2 ${Math.round(s.c.E2)}명이 일상 접촉을 이어가고 있어 신규 감염이 눈에 보이는 환자 수보다 빠릅니다.`,
      next: '증상자만 격리하지 말고 검사와 마스크로 증상 전 전파를 함께 줄이세요.',
    }),
    reward: { free: 'test', slow: { days: 3, mult: 0.9 } },
    penalty: { e2: { days: 1, mult: 1.3 }, warn: '무증상 전파 경고: 하루 동안 E2의 전파가 증가합니다.' } },

  { id: 'e2pick', concept: '증상 전 전파', level: 2, trigger: 'e2', minDay: 8,
    make: s => ({
      state: [`E2 ${Math.round(s.c.E2)}명`, `병상 여유 ${Math.round(pcCap(s) - s.c.H)}개`],
      q: 'E2(무증상 전파자)가 많을 때, 두 정책 중 더 직접적으로 효과가 있는 것은?',
      options: [
        ['검사 및 격리: 증상이 없어도 감염자를 찾아 전파 기회를 줄인다', 1],
        ['병상 확충: 입원 이전의 전파를 직접 줄여 준다', 0],
        ['시민 홍보: 감염자 수를 즉시 줄여 준다', 0]],
      hint: '병상은 치료 능력이고, E2의 문제는 "알려지지 않은 채 전파"입니다.',
      why: '검사와 격리는 증상 없는 E2·I1의 실제 전파 기회를 줄입니다. 병상은 전파가 아니라 치료를 늘립니다.',
      link: `E2가 ${Math.round(s.c.E2)}명이라 전파의 큰 부분이 증상 전에 일어납니다.`,
      next: 'E2가 많으면 검사·격리를, 입원자가 많으면 병상을 먼저 고려하세요.',
    }),
    reward: { budget: 80, free: 'test' }, penalty: { budget: -50, trust: -5 } },

  { id: 'over', concept: '의료 용량', level: 2, trigger: 'over', minDay: 1,
    make: s => ({
      state: [`입원자 ${Math.round(s.c.H)} > 병상 ${pcCap(s)}`, '의료 용량 초과'],
      q: '지금 가장 직접적으로 문제가 되는 것은 무엇일까요?',
      options: [
        ['의료 용량 초과로 치료가 지연되고 사망 위험이 증가할 수 있다', 1],
        ['감염자 수가 줄어들기 시작했다', 0],
        ['시민들이 방역수칙을 지나치게 잘 지키고 있다', 0]],
      hint: '병상·인력·장비보다 환자가 많으면 어떤 일이 생길까요?',
      why: '의료 용량을 넘으면 치료 시작이 늦어지고 같은 중증 환자도 더 많이 사망합니다.',
      link: `입원자가 병상보다 ${Math.round(s.c.H - pcCap(s))}명 많아 지금 이 순간에도 사망 위험이 올라가 있습니다.`,
      next: '입원자가 병상에 근접하면 초과 전에 병상 확충과 확산 억제를 병행하세요.',
    }),
    reward: { capBonus: 10, free: 'beds' }, penalty: { deaths: 3, trust: -5 } },

  { id: 'trade', concept: '정책 상충', level: 2, trigger: 'trust', minDay: 2,
    make: s => ({
      state: [`거리두기 ${s.pol.distance.lvl}단계 시행 중`, `시민 신뢰도 ${Math.round(s.trust)}`, `R_t = ${s.rt.toFixed(2)}`],
      q: '지금 정책의 대표적인 상충 관계는 무엇일까요?',
      options: [
        ['감염 확산은 줄지만 사회적 비용이 증가할 수 있다', 1],
        ['감염도 늘고 비용도 줄어든다', 0],
        ['방역을 강화할수록 비용은 항상 줄어든다', 0],
        ['방역과 시민 신뢰도는 서로 관계가 없다', 0]],
      hint: '강한 거리두기를 하면 시민 생활에는 어떤 부담이 생길까요?',
      why: '거리두기는 접촉을 줄여 감염을 낮추지만 경제·교육·일상에 비용을 주고 피로감으로 신뢰도가 떨어집니다.',
      link: `거리두기 유지로 신뢰도가 ${Math.round(s.trust)}까지 내려와 있습니다.`,
      next: '위험이 낮아지면 단계적으로 완화하고, 홍보로 신뢰도를 관리하세요.',
    }),
    reward: { free: 'campaign', trust: 10 }, penalty: { trust: -10, costMult: 1.25 } },

  { id: 'combo', concept: '의료 용량', level: 3, trigger: 'near', minDay: 14,
    make: s => ({
      state: [`입원자 ${Math.round(s.c.H)} / 병상 ${pcCap(s)}`, `시민 신뢰도 ${Math.round(s.trust)}`, `예산 ${Math.round(s.budget)}`],
      q: '의료 용량 초과를 막으면서 시민 신뢰도도 유지하려면 어떤 조합이 가장 좋을까요?',
      options: [
        ['검사·격리와 마스크로 확산을 늦추고, 병상을 늘리며, 홍보로 신뢰도를 관리한다', 1],
        ['거리두기를 최대로 올리고 홍보는 하지 않는다', 0],
        ['병상만 늘리고 다른 방역은 모두 해제한다', 0],
        ['아무 정책도 쓰지 않고 예산을 아낀다', 0]],
      hint: '확산 억제, 치료 능력, 신뢰도 관리를 모두 고려한 조합을 고르세요.',
      why: '확산을 늦추면 정점이 낮아지고, 병상은 남은 환자를 받아내며, 홍보는 신뢰도 하락을 막습니다. 한 가지로는 균형을 맞추기 어렵습니다.',
      link: `입원자가 병상의 ${Math.round(s.c.H / pcCap(s) * 100)}%이고 신뢰도는 ${Math.round(s.trust)}라 둘을 함께 지켜야 합니다.`,
      next: '정책을 하나씩 고르지 말고 억제·치료·신뢰도를 묶어서 생각하세요.',
    }),
    reward: { budget: 150, trust: 8, buff: { days: 3, bonus: 0.1 } },
    penalty: { budget: -80, trust: -8, costMult: 1.25 } },

  { id: 'near', concept: '의료 용량', level: 2, trigger: 'near', minDay: 2,
    make: s => ({
      state: [`입원자 ${Math.round(s.c.H)} / 병상 ${pcCap(s)}`, `병상 사용률 ${Math.round(s.c.H / pcCap(s) * 100)}%`, `R_t = ${s.rt.toFixed(2)}`],
      q: '입원자가 병상의 80%에 이르렀습니다. 지금 가장 적절한 판단은 무엇일까요?',
      options: [
        ['초과가 일어나기 전에 병상 확충과 확산 억제를 함께 시작한다', 1],
        ['아직 초과가 아니므로 상황이 더 나빠질 때까지 기다린다', 0],
        ['병상이 남아 있으니 방역 정책을 모두 해제한다', 0],
        ['입원 환자 집계를 중단해 수치를 낮춰 본다', 0]],
      hint: '오늘 감염된 사람은 며칠 뒤에 입원합니다. 지금 신규 감염이 며칠 뒤 입원자가 됩니다.',
      why: '입원은 감염보다 늦게 나타나므로 80%에서 움직이면 이미 초과가 가까운 상태입니다. 초과 전에 용량을 늘리고 유입을 줄여야 합니다.',
      link: `병상 ${pcCap(s)}개 중 ${Math.round(s.c.H)}개가 찼고 R_t ${s.rt.toFixed(2)}라 며칠 안에 초과할 수 있습니다.`,
      next: '병상 사용률이 80%를 넘으면 초과를 기다리지 말고 용량 확대와 확산 억제를 동시에 시작하세요.',
    }),
    reward: { budget: 100, trust: 3 }, penalty: { budget: -50, trust: -5 } },

  { id: 'decl1', concept: 'R_t', level: 1, trigger: 'decline', minDay: 4,
    make: s => ({
      state: ['현재 감염자 3일 연속 감소', `현재 감염자 ${Math.round(s.history.at(-1).inf)}명`, `R_t = ${s.rt.toFixed(2)}`],
      q: '감염자 수가 3일 연속 줄고 있습니다. 가장 가능성 높은 해석은 무엇일까요?',
      options: [
        ['새로 감염되는 사람보다 회복·사망하는 사람이 많아, R_t가 1 근처이거나 1보다 작아졌을 가능성이 높다', 1],
        ['감염병이 완전히 사라졌다', 0],
        ['E2가 모두 회복했으므로 더 이상 전파가 없다', 0],
        ['R_t가 갑자기 3배가 되었다', 0]],
      hint: '감염자가 줄려면 새 감염보다 회복·사망이 많아야 합니다. R_t의 기준선은 1입니다.',
      why: '현재 감염자는 새 감염이 들어오고 회복·사망이 빠지는 균형입니다. 줄고 있다면 새 감염이 줄어 R_t가 1 근처 이하일 가능성이 큽니다.',
      link: `지금 R_t ${s.rt.toFixed(2)}이고 감염자가 줄고 있지만 아직 ${Math.round(s.history.at(-1).inf)}명이 남아 있습니다.`,
      next: '감소가 보여도 R_t를 함께 확인하고, 정책을 풀기 전에 1 아래가 유지되는지 보세요.',
    }),
    reward: { budget: 60, trust: 3 }, penalty: { budget: -30, trust: -3 } },

  { id: 'decl2', concept: '정책 상충', level: 2, trigger: 'decline', minDay: 6,
    make: s => ({
      state: ['현재 감염자 3일 연속 감소', `예산 ${Math.round(s.budget)} · 신뢰도 ${Math.round(s.trust)}`, `R_t = ${s.rt.toFixed(2)}`],
      q: '감염자가 3일 연속 감소하는 지금, 정책의 비용을 어떻게 다루는 것이 가장 적절할까요?',
      options: [
        ['감소세가 이어지는지 지켜보며 비용이 큰 정책부터 한 단계씩 완화한다', 1],
        ['모든 정책을 즉시 전면 해제한다', 0],
        ['비용이 들어도 모든 정책을 최대로 계속 유지한다', 0],
        ['검사를 중단해 비용을 줄이고 확진자 수가 보이지 않게 한다', 0]],
      hint: '너무 빨리 풀면 재확산, 너무 오래 유지하면 비용이 쌓입니다.',
      why: '방역은 감염 감소와 사회적 비용 사이의 균형입니다. 단계적 완화는 비용을 줄이면서 재확산 위험을 관리합니다.',
      link: `감염자가 줄고 있어 유지비(예산 ${Math.round(s.budget)}, 신뢰도 ${Math.round(s.trust)})를 줄일 여지가 생겼습니다.`,
      next: '감소세가 확인되면 정책 검토에서 비용이 큰 정책부터 한 단계씩 낮추고 R_t를 지켜보세요.',
    }),
    reward: { budget: 80, trust: 8 }, penalty: { budget: -50, inf: { days: 1, mult: 1.1 } } },

  { id: 'rtapp', concept: 'R_t', level: 3, trigger: 'rt', minDay: 14,
    make: s => ({
      state: [`R_t = ${s.rt.toFixed(2)}`, `거리두기 ${s.pol.distance.lvl}단계`, `신뢰도 ${Math.round(s.trust)} · 예산 ${Math.round(s.budget)}`],
      q: `R_t가 ${s.rt.toFixed(2)}입니다. 시민 신뢰도를 크게 깎지 않으면서 R_t를 1 아래로 낮추려면 어떤 조합이 가장 효과적일까요?`,
      options: [
        ['마스크와 환기 + 검사 및 격리: 전파 확률과 전파 기회를 함께 줄인다', 1],
        ['병상 확충만: 치료 능력은 늘지만 전파는 그대로다', 0],
        ['홍보 캠페인만: 신뢰도는 오르지만 전파를 직접 줄이지 못한다', 0],
        ['거리두기 3단계 최대 강화: 효과는 크지만 신뢰도가 매일 크게 깎인다', 0]],
      hint: 'R_t를 낮추는 것은 접촉, 전파 확률, 전파 기회입니다. 신뢰도 부담이 적은 쪽을 고르세요.',
      why: '마스크는 접촉당 전파 확률을, 검사·격리는 E2·I1의 전파 기회를 줄여 R_t를 낮추면서 거리두기처럼 신뢰도를 매일 깎지 않습니다.',
      link: `R_t ${s.rt.toFixed(2)}를 1 아래로 내려야 하는데 신뢰도가 ${Math.round(s.trust)}라 신뢰도 부담이 큰 정책은 신중해야 합니다.`,
      next: 'R_t를 낮출 때는 효과와 신뢰도·예산 부담을 함께 비교해 조합을 만드세요.',
    }),
    reward: { budget: 120, trust: 3, free: 'test' }, penalty: { trust: -5, inf: { days: 1, mult: 1.1 } } },

  { id: 'flatapp', concept: '유행곡선 평탄화', level: 3, trigger: 'near', minDay: 14,
    make: s => {
      const cap = pcCap(s), hi = Math.round(cap * 2.4), lo = Math.round(cap * 0.9);
      return {
        state: [`입원자 ${Math.round(s.c.H)} / 병상 ${cap}`, `R_t = ${s.rt.toFixed(2)}`],
        q: `병상이 ${cap}개일 때, 두 시나리오 중 유행곡선 평탄화에 성공한 쪽은? ㉠ 10일 만에 입원자가 정점 ${hi}명까지 올랐다가 줄어든다 ㉡ 25일에 걸쳐 입원자가 정점 ${lo}명 안팎에서 유지된다`,
        options: [
          [`㉡: 총 기간은 길어도 정점이 병상 ${cap}개 아래라 모든 환자를 치료할 수 있다`, 1],
          ['㉠: 짧게 끝나므로 평탄화에 성공한 것이다', 0],
          ['곡선의 모양은 중요하지 않고 총 입원 환자 수만 적으면 된다', 0],
          ['두 시나리오는 의료 용량 관점에서 차이가 없다', 0]],
        hint: '평탄화의 기준은 "정점이 의료 용량선 아래에 있는가"입니다.',
        why: `㉠은 정점 ${hi}명이 병상 ${cap}개를 크게 넘어 치료 지연이 생깁니다. ㉡은 느리지만 정점이 용량 아래라 치료가 가능합니다.`,
        link: `지금 입원자 ${Math.round(s.c.H)}명으로 병상 ${cap}개에 다가가 ㉠처럼 정점이 용량을 넘길 위험이 있습니다.`,
        next: '곡선의 높이와 길이를 함께 보고, 정점이 병상선 아래에 머물도록 확산 속도를 늦추세요.',
      };
    },
    reward: { budget: 120, trust: 3, buff: { days: 3, bonus: 0.1 } }, penalty: { budget: -60, costMult: 1.25 } },

  { id: 'e2app', concept: '증상 전 전파', level: 3, trigger: 'e2', minDay: 14,
    make: s => ({
      state: [`E2 ${Math.round(s.c.E2)}명`, `증상자(I1+I2) ${Math.round(s.c.I1 + s.c.I2)}명`, `검사 및 격리 ${s.pol.test.lvl}단계`],
      q: `증상자 격리 중심으로 대응 중인데 E2가 ${Math.round(s.c.E2)}명입니다. 신규 감염이 잘 줄지 않는 이유와 가장 적절한 보완책은?`,
      options: [
        ['증상 전 E2가 계속 전파하므로, 검사 및 격리로 무증상 감염자를 찾고 마스크로 전파 확률을 낮춘다', 1],
        ['증상자 격리를 더 강하게 하면 E2의 전파도 자동으로 막힌다', 0],
        ['병상을 늘리면 E2의 전파가 줄어든다', 0],
        ['E2는 전파력이 없으므로 기다리면 된다', 0]],
      hint: 'E2는 증상이 없어 증상자 격리의 대상이 되지 않습니다.',
      why: 'E2는 증상 없이 전파합니다. 증상자만 격리하면 이들은 그대로 접촉을 이어가므로 검사로 찾아내고 마스크로 전파 확률을 낮춰야 합니다.',
      link: `E2 ${Math.round(s.c.E2)}명이 증상자 ${Math.round(s.c.I1 + s.c.I2)}명과 달리 눈에 띄지 않게 전파하고 있습니다.`,
      next: 'E2가 많을 때는 증상자 격리만으로 부족하니 검사·격리 확대와 마스크를 함께 쓰세요.',
    }),
    reward: { budget: 100, free: 'mask', slow: { days: 3, mult: 0.9 } },
    penalty: { budget: -40, e2: { days: 1, mult: 1.3 }, warn: '무증상 전파 경고: 하루 동안 E2의 전파가 증가합니다.' } },

  { id: 'tradeapp', concept: '정책 상충', level: 3, trigger: 'trust', minDay: 14,
    make: s => ({
      state: [`거리두기 ${s.pol.distance.lvl}단계`, `시민 신뢰도 ${Math.round(s.trust)}`, `예산 ${Math.round(s.budget)}`],
      q: `거리두기 ${s.pol.distance.lvl}단계 유지 중 신뢰도가 ${Math.round(s.trust)}입니다. 억제 효과는 지키면서 사회적 비용을 줄이는 가장 균형 잡힌 방법은?`,
      options: [
        ['마스크·검사처럼 신뢰도 부담이 적은 정책으로 일부를 대체하고, 홍보로 신뢰도를 회복한다', 1],
        ['신뢰도와 관계없이 거리두기를 최대로 유지한다', 0],
        ['모든 정책을 즉시 해제한다', 0],
        ['병상만 확충하고 나머지 방역은 중단한다', 0]],
      hint: '거리두기는 효과가 크지만 신뢰도를 매일 깎습니다. 부담이 적은 정책으로 효과를 나누세요.',
      why: '비용이 큰 정책 하나에 기대면 신뢰도가 무너집니다. 부담이 적은 정책으로 효과를 분담하고 신뢰도를 회복하면 억제와 비용을 함께 관리할 수 있습니다.',
      link: `거리두기 ${s.pol.distance.lvl}단계로 신뢰도가 ${Math.round(s.trust)}까지 내려와 0이 되면 작전이 실패합니다.`,
      next: '신뢰도가 낮아지면 정책을 한꺼번에 풀지 말고 부담이 적은 정책과 홍보로 균형을 잡으세요.',
    }),
    reward: { budget: 50, trust: 10, free: 'campaign' }, penalty: { trust: -10, costMult: 1.25 } },

  { id: 'overapp', concept: '의료 용량', level: 3, trigger: 'over', minDay: 14,
    make: s => ({
      state: [`입원자 ${Math.round(s.c.H)} > 병상 ${pcCap(s)}`, `초과 ${Math.round(s.c.H - pcCap(s))}명`, `시민 신뢰도 ${Math.round(s.trust)}`],
      q: `입원자가 병상을 ${Math.round(s.c.H - pcCap(s))}명 초과했습니다. 사망 위험을 줄이기 위한 가장 적절한 이중 대응은?`,
      options: [
        ['병상을 늘려 수용 능력을 높이고, 검사·격리와 마스크로 앞으로 입원할 신규 감염을 줄인다', 1],
        ['거리두기를 해제해 환자 이동을 늘린다', 0],
        ['홍보만 해서 시민 신뢰도만 회복한다', 0],
        ['초과 인원 집계를 줄여 보고한다', 0]],
      hint: '지금 입원한 사람을 치료할 능력과 앞으로 입원할 사람의 수, 둘 다 다뤄야 합니다.',
      why: '초과를 줄이려면 수용 능력을 늘리는 동시에 앞으로 입원할 환자를 만드는 신규 감염을 줄여야 합니다. 한쪽만으로는 초과가 이어집니다.',
      link: `병상보다 ${Math.round(s.c.H - pcCap(s))}명 많아 치료 지연으로 사망 위험이 올라간 상태입니다.`,
      next: '의료 용량이 넘치면 병상 확충과 확산 억제를 동시에 쓰세요.',
    }),
    reward: { budget: 120, trust: 3, capBonus: 5 }, penalty: { budget: -50, trust: -5, deaths: 2 } },
];
