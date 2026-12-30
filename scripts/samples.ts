import type { Values } from '../src/types.ts'

/** Example facts, mostly Tarangini Packaging's, used to show and test the story bank. */
const loan = { lender: 'Beaver', total: '₹1.2 crore' }
const ending = { year: '2024-25', capital: '₹1 lakh', sales: '₹11.25 crore' }
const owners = { owners: 'five animals' }
const several = { years: 'two', Years: 'Two' }
export const SAMPLES: Record<string, Values> = {
  A1: { month: 'July 2016', names: 'Sparrow and Badger', shop: 'box shop', capital: '₹1 lakh' },
  A1a: { month: 'July 2016', names: 'Sparrow and Badger', shop: 'box shop' }, A1b: { shop: 'box shop', year: '2016-17' }, YEAR: { year: '2020-21' },
  A2: { month: 'February 2019', raised: '₹45 lakh' },
  A3: { lender: 'Beaver', amount: '₹1.2 crore' }, A4: loan, A5: { ...loan, amount: '₹50 lakh' }, A6: loan,
  A7: { joined: 'Fox' }, A8: { left: 'Badger' }, A9: { left: 'Badger', joined: 'Fox' },
  A10: owners, A11: { owners: 'two animals' },
  B1: { sales: '₹18.4 lakh', profit: '₹3.1 lakh' }, B1a: { sales: '₹50 lakh', profit: '₹5 lakh' },
  B1f: { result: 'a small profit' }, CLIMB: { mark: '₹2 crore' }, STUMBLE: { year: '2019-20' }, B8b: { profit: '₹22.6 lakh' }, GOING: { names: 'Sparrow and Fox' },
  B2: { sales: '₹2.15 crore', times: '2.2' }, B3: { sales: '₹11.25 crore', percent: '26%' }, B4: { sales: '₹2.95 crore' },
  B5: { sales: '₹1.98 crore', percent: '8%' }, B6: { profit: '₹4.1 lakh' },
  B7: { before: '₹77 lakh', profit: '₹1.02 crore' }, B7a: { before: '₹28 lakh', profit: '₹15 lakh' },
  B8: { profit: '₹22.6 lakh' }, B9: { profit: '₹29.8 lakh' }, B9a: { profit: '₹6 lakh' }, B10: { mark: '₹10 crore' },
  C1: { Worse: 'Worse, a' }, C1a: { Worse: 'Worse, a', ...several }, MESSY: several, C7a: several, C8a: several, C5n: { lender: 'Beaver', filed: 'June 2019' },
  C2: { sales: '₹4.13 crore', before: '₹1.98 crore', since: '2019-20' }, C4: { wrongUnit: 'lakh', rightUnit: 'crore' },
  C5: { lender: 'Beaver', filed: 'June 2019', guess: 'June 2023' }, C6: owners,
  D1: { ...ending, along: ', with a big stumble along the way' }, D2: { ...ending, keeping: 'keeping ₹9 of every ₹100 sold' },
  D2b: { year: '2019-20', capital: '₹1 lakh', sales: '₹1.98 crore', profit: '₹22.6 lakh' },
  D1a: { first: '₹18.4 lakh', sales: '₹11.25 crore', along: ', with a big stumble along the way' }, D1b: { sales: '₹12.4 lakh' },
  D2a: { year: '2024-25', sales: '₹11.25 crore', keeping: 'keeping ₹9 of every ₹100 sold' }, D2d: { sales: '₹1.42 crore' },
  D2c: { year: '2023-24', sales: '₹12.4 lakh', result: 'a small loss' },
  D3: { problems: 'One year is missing and one date looks wrong' }, E5: { count: '40' },
}
