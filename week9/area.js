(function (makeArea) {
  'use strict';
  const area = makeArea();
  if (typeof module === 'object' && module.exports) module.exports = area;
  if (typeof window !== 'undefined') window.Area = area;
})(function makeArea() {
  'use strict';
  const ratios = Object.freeze([0.25, 0.5, 0.75, 1]);

  function fraction(numerator, denominator = 1) {
    let a = Math.abs(numerator);
    let b = Math.abs(denominator);
    while (b) [a, b] = [b, a % b];
    const n = Math.abs(numerator) / a;
    const d = Math.abs(denominator) / a;
    const sign = numerator * denominator < 0 ? '−' : '';
    return sign + (d === 1 ? String(n) : `${n}/${d}`);
  }

  function measurement(value, digits = 3) {
    const rounded = Number(value.toFixed(digits));
    return { text: String(rounded === 0 ? 0 : rounded).replace('-', '−'), approximate: Math.abs(value - rounded) > 1e-12 };
  }

  function model(W, H) {
    const y = x => H * (1 - x / W);
    const S = x => x * y(x);
    const max = W * H / 4;
    const slope = fraction(H, W);
    const middle = fraction(W, 2);
    const maximum = fraction(W * H, 4);
    const quadratic = slope === '1' ? '' : slope.includes('/') ? `(${slope})` : slope;
    const general = `S(x) = ${H}x − ${quadratic}x²`;
    const completed = `S(x) = −${quadratic}(x − ${middle})² + ${maximum}`;

    function target(ratio) {
      if (!ratios.includes(ratio)) throw new RangeError('지원하는 목표 비율이 아닙니다.');
      const area = max * ratio;
      const exactArea = fraction(W * H * (ratio * 4), 16);
      const solution = (value, exact, irrational = false) => ({ value, exact, irrational });
      if (ratio === 1) return { area, exactArea, solutions: [solution(W / 2, middle)] };
      if (ratio === 0.75) {
        return { area, exactArea, solutions: [solution(W / 4, fraction(W, 4)), solution(3 * W / 4, fraction(3 * W, 4))] };
      }
      const radicand = ratio === 0.5 ? 2 : 3;
      const factor = fraction(W, 4);
      const solutions = [-1, 1].map(sign => {
        const operator = sign < 0 ? '−' : '+';
        let exact;
        if (W % 4 === 0) {
          const coefficient = W / 4 === 1 ? '' : factor;
          exact = `${middle} ${operator} ${coefficient}√${radicand}`;
        } else {
          const [numerator, denominator] = factor.split('/');
          const term = `2 ${operator} √${radicand}`;
          exact = `${numerator === '1' ? '' : numerator}(${term})/${denominator}`;
        }
        return solution(W * (2 + sign * Math.sqrt(radicand)) / 4, exact, true);
      });
      return { area, exactArea, solutions };
    }

    return { W, H, y, S, max, slope, middle, maximum, general, completed, target };
  }

  function solutionText(solution) {
    const { value, exact, irrational } = solution;
    return `x = ${exact}${irrational ? ` ≈ ${measurement(value).text}` : ''}`;
  }

  return { model, fraction, measurement, solutionText, ratios, source: makeArea.toString() };
});
