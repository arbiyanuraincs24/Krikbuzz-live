
import { useMemo, useState } from "react";
import "./RecordsPage.css";

/*
  KRIKBUZZ LIVE — CRICKET RECORDS & FACTS

  Frontend-only static catalogue.
  No API calls, database queries or backend dependencies.

  Historical records are curated from the listed sources.
  Current leaderboards should be rechecked periodically.
*/

const categories = [
  "All Records",
  "International",
  "World Cups",
  "Franchise",
  "Women's Cricket",
  "Historic",
  "Unbelievable",
];

const formats = [
  "All Formats",
  "Test",
  "ODI",
  "T20I",
  "T20",
  "Multi-format",
];

const recordTypes = [
  "All Types",
  "Batting",
  "Bowling",
  "Team",
  "Partnership",
  "Fielding",
  "All-rounder",
  "Milestone",
];

const records = [
  // --------------------------------------------------
  // INTERNATIONAL — BATTING
  // --------------------------------------------------

  {
    id: 1,
    title: "Most international runs",
    value: "34,357",
    holder: "Sachin Tendulkar",
    country: "India",
    categories: ["International", "Historic"],
    format: "Multi-format",
    type: "Batting",
    competition: "International cricket",
    year: "2013",
    detail:
      "Sachin Tendulkar finished his international career with 34,357 runs across Tests, ODIs and T20Is.",
    source: "Cricbuzz Statistics",
    sourceUrl: "https://www.cricbuzz.com/cricket-stats",
  },
  {
    id: 2,
    title: "Most international centuries",
    value: "100",
    holder: "Sachin Tendulkar",
    country: "India",
    categories: ["International", "Historic"],
    format: "Multi-format",
    type: "Batting",
    competition: "International cricket",
    year: "2012",
    detail:
      "The first and only batter to reach 100 international centuries.",
    source: "ICC / BCCI",
    sourceUrl: "https://www.icc-cricket.com/",
  },
  {
    id: 3,
    title: "Most Test runs",
    value: "15,921",
    holder: "Sachin Tendulkar",
    country: "India",
    categories: ["International"],
    format: "Test",
    type: "Batting",
    competition: "Men's Test cricket",
    year: "2013",
    detail:
      "Tendulkar holds the highest career run tally in men's Test cricket.",
    source: "BCCI Statistics",
    sourceUrl: "https://live-bccitv.epicon.in/stats/test?platform=international&type=men",
  },
  {
    id: 4,
    title: "Highest individual Test score",
    value: "400*",
    holder: "Brian Lara",
    country: "West Indies",
    categories: ["International", "Historic"],
    format: "Test",
    type: "Batting",
    competition: "West Indies vs England",
    year: "2004",
    detail:
      "Lara became the first batter to score 400 in a Test innings and remains the men's record holder.",
    source: "Cricbuzz Statistics",
    sourceUrl: "https://www.cricbuzz.com/cricket-stats",
  },
  {
    id: 5,
    title: "Most Test double centuries",
    value: "12",
    holder: "Don Bradman",
    country: "Australia",
    categories: ["International", "Historic"],
    format: "Test",
    type: "Batting",
    competition: "Men's Test cricket",
    year: "1948",
    detail:
      "Bradman holds the record for the most double centuries in men's Test cricket.",
    source: "Cricbuzz Statistics",
    sourceUrl: "https://www.cricbuzz.com/cricket-stats",
  },
  {
    id: 6,
    title: "Fastest Test triple century",
    value: "278 balls",
    holder: "Virender Sehwag",
    country: "India",
    categories: ["International", "Unbelievable"],
    format: "Test",
    type: "Batting",
    competition: "India vs South Africa",
    year: "2008",
    detail:
      "Sehwag reached 300 in just 278 deliveries at Chennai.",
    source: "Cricbuzz Statistics",
    sourceUrl: "https://www.cricbuzz.com/cricket-stats",
  },
  {
    id: 7,
    title: "Most ODI runs",
    value: "18,426",
    holder: "Sachin Tendulkar",
    country: "India",
    categories: ["International"],
    format: "ODI",
    type: "Batting",
    competition: "Men's ODI cricket",
    year: "2012",
    detail:
      "Tendulkar retired as the leading run-scorer in men's ODI cricket.",
    source: "ICC",
    sourceUrl: "https://www.icc-cricket.com/news/virat-kohli-scales-another-remarkable-odi-record",
  },
  {
    id: 8,
    title: "Most ODI centuries",
    value: "55",
    holder: "Virat Kohli",
    country: "India",
    categories: ["International"],
    format: "ODI",
    type: "Batting",
    competition: "Men's ODI cricket",
    year: "2026",
    detail:
      "Kohli moved past Sachin Tendulkar's previous record of 49 ODI centuries.",
    source: "ICC",
    sourceUrl: "https://www.icc-cricket.com/news/virat-kohli-scales-another-remarkable-odi-record",
  },
  {
    id: 9,
    title: "Highest individual ODI score",
    value: "264",
    holder: "Rohit Sharma",
    country: "India",
    categories: ["International", "Unbelievable"],
    format: "ODI",
    type: "Batting",
    competition: "India vs Sri Lanka",
    year: "2014",
    detail:
      "Rohit scored 264 at Eden Gardens, the highest individual score in men's ODI cricket.",
    source: "Cricbuzz Statistics",
    sourceUrl: "https://www.cricbuzz.com/cricket-stats",
  },
  {
    id: 10,
    title: "Fastest men's ODI century",
    value: "31 balls",
    holder: "AB de Villiers",
    country: "South Africa",
    categories: ["International", "Unbelievable"],
    format: "ODI",
    type: "Batting",
    competition: "South Africa vs West Indies",
    year: "2015",
    detail:
      "De Villiers smashed the fastest men's ODI century in Johannesburg.",
    source: "ICC",
    sourceUrl: "https://www.icc-cricket.com/",
  },

  // --------------------------------------------------
  // INTERNATIONAL — BOWLING
  // --------------------------------------------------

  {
    id: 11,
    title: "Most Test wickets",
    value: "800",
    holder: "Muttiah Muralitharan",
    country: "Sri Lanka",
    categories: ["International"],
    format: "Test",
    type: "Bowling",
    competition: "Men's Test cricket",
    year: "2010",
    detail:
      "Muralitharan is the only bowler to reach 800 men's Test wickets.",
    source: "Cricbuzz Statistics",
    sourceUrl: "https://www.cricbuzz.com/cricket-stats",
  },
  {
    id: 12,
    title: "Most ODI wickets",
    value: "534",
    holder: "Muttiah Muralitharan",
    country: "Sri Lanka",
    categories: ["International"],
    format: "ODI",
    type: "Bowling",
    competition: "Men's ODI cricket",
    year: "2011",
    detail:
      "Muralitharan finished his ODI career with 534 wickets.",
    source: "Cricbuzz Statistics",
    sourceUrl: "https://www.cricbuzz.com/cricket-stats",
  },
  {
    id: 13,
    title: "Best bowling figures in a Test innings",
    value: "10/53",
    holder: "Jim Laker",
    country: "England",
    categories: ["International", "Historic", "Unbelievable"],
    format: "Test",
    type: "Bowling",
    competition: "England vs Australia",
    year: "1956",
    detail:
      "Laker dismissed all ten Australian batters in an innings at Old Trafford.",
    source: "MCC / Test records",
    sourceUrl: "https://www.lords.org/",
  },
  {
    id: 14,
    title: "Ten wickets in a Test innings",
    value: "10/74",
    holder: "Anil Kumble",
    country: "India",
    categories: ["International", "Historic", "Unbelievable"],
    format: "Test",
    type: "Bowling",
    competition: "India vs Pakistan",
    year: "1999",
    detail:
      "Kumble became the second bowler in Test history to take all ten wickets in an innings.",
    source: "BCCI",
    sourceUrl: "https://www.bcci.tv/",
  },
  {
    id: 15,
    title: "Best bowling figures in men's ODI cricket",
    value: "8/19",
    holder: "Chaminda Vaas",
    country: "Sri Lanka",
    categories: ["International"],
    format: "ODI",
    type: "Bowling",
    competition: "Sri Lanka vs Zimbabwe",
    year: "2001",
    detail:
      "Vaas took eight wickets for just 19 runs in Colombo.",
    source: "Cricbuzz Statistics",
    sourceUrl: "https://www.cricbuzz.com/cricket-stats",
  },

  // --------------------------------------------------
  // WORLD CUP RECORDS
  // --------------------------------------------------

  {
    id: 16,
    title: "Most runs in a men's ODI World Cup edition",
    value: "765",
    holder: "Virat Kohli",
    country: "India",
    categories: ["World Cups", "International"],
    format: "ODI",
    type: "Batting",
    competition: "2023 Men's Cricket World Cup",
    year: "2023",
    detail:
      "Kohli scored 765 runs in the 2023 World Cup, surpassing Sachin Tendulkar's previous edition record.",
    source: "ICC",
    sourceUrl: "https://www.icc-cricket.com/tournaments/cricketworldcup/news/a-tournament-of-wonders-all-the-records-that-broke-at-the-cricket-world-cup-2023",
  },
  {
    id: 17,
    title: "Most wickets in a men's ODI World Cup edition",
    value: "24",
    holder: "Mohammed Shami",
    country: "India",
    categories: ["World Cups", "International"],
    format: "ODI",
    type: "Bowling",
    competition: "2023 Men's Cricket World Cup",
    year: "2023",
    detail:
      "Shami finished the 2023 tournament with 24 wickets.",
    source: "ICC Tournament Review",
    sourceUrl: "https://images.icc-cricket.com/image/upload/prd/qwvclbu3fdykkryklhou.pdf",
  },
  {
    id: 18,
    title: "Most men's ODI World Cup titles",
    value: "6 titles",
    holder: "Australia",
    country: "Australia",
    categories: ["World Cups"],
    format: "ODI",
    type: "Team",
    competition: "Men's Cricket World Cup",
    year: "2023",
    detail:
      "Australia won the tournament in 1987, 1999, 2003, 2007, 2015 and 2023.",
    source: "ICC",
    sourceUrl: "https://www.icc-cricket.com/tournaments/cricketworldcup",
  },
  {
    id: 19,
    title: "Most appearances in men's ODI World Cup finals",
    value: "8 finals",
    holder: "Australia",
    country: "Australia",
    categories: ["World Cups"],
    format: "ODI",
    type: "Team",
    competition: "Men's Cricket World Cup",
    year: "2023",
    detail:
      "Australia have appeared in eight men's ODI World Cup finals.",
    source: "ICC",
    sourceUrl: "https://www.icc-cricket.com/tournaments/cricketworldcup/news/a-tournament-of-wonders-all-the-records-that-broke-at-the-cricket-world-cup-2023",
  },
  {
    id: 20,
    title: "Highest individual score in a men's World Cup final",
    value: "137",
    holder: "Travis Head",
    country: "Australia",
    categories: ["World Cups"],
    format: "ODI",
    type: "Batting",
    competition: "2023 World Cup Final",
    year: "2023",
    detail:
      "Head scored 137 against India in the 2023 World Cup final.",
    source: "ICC",
    sourceUrl: "https://www.icc-cricket.com/tournaments/cricketworldcup/news/a-tournament-of-wonders-all-the-records-that-broke-at-the-cricket-world-cup-2023",
  },

  // --------------------------------------------------
  // WOMEN'S CRICKET
  // --------------------------------------------------

  {
    id: 21,
    title: "Most women's ODI runs",
    value: "7,805",
    holder: "Mithali Raj",
    country: "India",
    categories: ["Women's Cricket", "International"],
    format: "ODI",
    type: "Batting",
    competition: "Women's ODI cricket",
    year: "2022",
    detail:
      "Mithali Raj retired as the leading run-scorer in women's ODI cricket.",
    source: "ICC",
    sourceUrl: "https://www.icc-cricket.com/news/raj-joins-pantheon-of-greats",
  },
  {
    id: 22,
    title: "Highest individual women's ODI score",
    value: "232*",
    holder: "Amelia Kerr",
    country: "New Zealand",
    categories: ["Women's Cricket", "International"],
    format: "ODI",
    type: "Batting",
    competition: "New Zealand vs Ireland",
    year: "2018",
    detail:
      "Kerr scored an unbeaten 232 against Ireland, surpassing Belinda Clark's previous record of 229*.",
    source: "ICC",
    sourceUrl: "https://www.icc-cricket.com/",
  },
  {
    id: 23,
    title: "Most women's ODI wickets",
    value: "255",
    holder: "Jhulan Goswami",
    country: "India",
    categories: ["Women's Cricket", "International"],
    format: "ODI",
    type: "Bowling",
    competition: "Women's ODI cricket",
    year: "2022",
    detail:
      "Goswami retired as the leading wicket-taker in women's ODI cricket.",
    source: "ICC",
    sourceUrl: "https://www.icc-cricket.com/",
  },
  {
    id: 24,
    title: "Highest individual women's Test score",
    value: "242",
    holder: "Kiran Baluch",
    country: "Pakistan",
    categories: ["Women's Cricket", "International"],
    format: "Test",
    type: "Batting",
    competition: "Pakistan vs West Indies",
    year: "2004",
    detail:
      "Baluch scored 242 in Karachi, setting the women's Test individual score record.",
    source: "ICC",
    sourceUrl: "https://www.icc-cricket.com/",
  },
  {
    id: 25,
    title: "Most women's T20I runs",
    value: "4,788",
    holder: "Smriti Mandhana",
    country: "India",
    categories: ["Women's Cricket", "International"],
    format: "T20I",
    type: "Batting",
    competition: "Women's T20I cricket",
    year: "2026",
    detail:
      "Mandhana became the leading run-scorer in women's T20Is in September 2026.",
    source: "ICC",
    sourceUrl: "https://www.icc-cricket.com/news/star-batter-mandhana-sets-historic-milestone-in-women-s-t20is",
  },
  {
    id: 26,
    title: "Most runs in a women's World Cup edition",
    value: "434",
    holder: "Smriti Mandhana",
    country: "India",
    categories: ["Women's Cricket", "World Cups"],
    format: "ODI",
    type: "Batting",
    competition: "2025 Women's Cricket World Cup",
    year: "2025",
    detail:
      "Mandhana finished the 2025 tournament as one of its leading batting performers.",
    source: "ICC",
    sourceUrl: "https://www.icc-cricket.com/tournaments/womenscricketworldcup",
  },
  {
    id: 27,
    title: "First women's ODI double century",
    value: "229",
    holder: "Belinda Clark",
    country: "Australia",
    categories: ["Women's Cricket", "Historic"],
    format: "ODI",
    type: "Batting",
    competition: "Australia vs Denmark",
    year: "1997",
    detail:
      "Clark became the first batter to score a double century in women's ODI cricket.",
    source: "ICC",
    sourceUrl: "https://www.icc-cricket.com/",
  },

  // --------------------------------------------------
  // IPL AND FRANCHISE CRICKET
  // --------------------------------------------------

  {
    id: 28,
    title: "Most IPL runs",
    value: "9,336",
    holder: "Virat Kohli",
    country: "India",
    categories: ["Franchise"],
    format: "T20",
    type: "Batting",
    competition: "Indian Premier League",
    year: "2026",
    detail:
      "Kohli leads the IPL all-time run charts in the December 2026 records archive.",
    source: "IPL Records Archive",
    sourceUrl: "https://www.ipl.com/records/ipl",
  },
  {
    id: 29,
    title: "Most IPL wickets",
    value: "233",
    holder: "Yuzvendra Chahal",
    country: "India",
    categories: ["Franchise"],
    format: "T20",
    type: "Bowling",
    competition: "Indian Premier League",
    year: "2026",
    detail:
      "Chahal leads the IPL all-time wicket charts.",
    source: "IPL Records Archive",
    sourceUrl: "https://www.ipl.com/records/ipl",
  },
  {
    id: 30,
    title: "Highest individual IPL score",
    value: "175*",
    holder: "Chris Gayle",
    country: "West Indies",
    categories: ["Franchise", "Unbelievable"],
    format: "T20",
    type: "Batting",
    competition: "RCB vs Pune Warriors",
    year: "2013",
    detail:
      "Gayle smashed an unbeaten 175 from 66 balls for Royal Challengers Bengaluru.",
    source: "IPL Records Archive",
    sourceUrl: "https://www.ipl.com/records/ipl",
  },
  
    {
  id: 31,
  title: "Fastest IPL century",
  value: "30 balls",
  holder: "Chris Gayle",
  country: "West Indies",
  categories: ["Franchise", "Unbelievable"],
  format: "T20",
  type: "Batting",
  competition: "Royal Challengers Bangalore vs Pune Warriors India",
  year: "2013",
  detail:
    "Chris Gayle smashed the fastest century in IPL history, reaching 100 in just 30 balls. He finished unbeaten on 175 off 66 balls, including 17 sixes.",
  source: "IPL Records Archive",
  sourceUrl: "https://www.ipl.com/records/batting-ipl-fastest-centuries",
},
  {
    id: 32,
    title: "Highest IPL team total",
    value: "287/3",
    holder: "Sunrisers Hyderabad",
    country: "India",
    categories: ["Franchise"],
    format: "T20",
    type: "Team",
    competition: "Sunrisers Hyderabad",
    year: "2024",
    detail:
      "Sunrisers Hyderabad set the IPL team-total record with 287/3.",
    source: "IPL Records Archive",
    sourceUrl: "https://www.ipl.com/records/ipl",
  },
  {
    id: 33,
    title: "Highest IPL partnership",
    value: "229 runs",
    holder: "Virat Kohli & AB de Villiers",
    country: "India / South Africa",
    categories: ["Franchise"],
    format: "T20",
    type: "Partnership",
    competition: "Royal Challengers Bengaluru",
    year: "2016",
    detail:
      "Kohli and de Villiers combined for a famous 229-run partnership.",
    source: "IPL Records Archive",
    sourceUrl: "https://www.ipl.com/records/ipl",
  },
  {
    id: 34,
    title: "Fastest IPL fifty",
    value: "13 balls",
    holder: "Urvil Patel",
    country: "India",
    categories: ["Franchise", "Unbelievable"],
    format: "T20",
    type: "Batting",
    competition: "Indian Premier League",
    year: "2025",
    detail:
      "Urvil Patel reached his IPL half-century in just 13 deliveries.",
    source: "IPL Records Archive",
    sourceUrl: "https://www.ipl.com/records/ipl",
  },
  {
    id: 35,
    title: "Most IPL centuries",
    value: "9",
    holder: "Virat Kohli",
    country: "India",
    categories: ["Franchise"],
    format: "T20",
    type: "Batting",
    competition: "Indian Premier League",
    year: "2026",
    detail:
      "Kohli leads the all-time IPL centuries list.",
    source: "IPL Records Archive",
    sourceUrl: "https://www.ipl.com/records/ipl",
  },

  // --------------------------------------------------
  // TEAM AND PARTNERSHIP RECORDS
  // --------------------------------------------------

  {
    id: 36,
    title: "Highest Test team total",
    value: "952/6",
    holder: "Sri Lanka",
    country: "Sri Lanka",
    categories: ["International", "Unbelievable"],
    format: "Test",
    type: "Team",
    competition: "Sri Lanka vs India",
    year: "1997",
    detail:
      "Sri Lanka piled up 952/6 declared against India in Colombo.",
    source: "Cricbuzz Statistics",
    sourceUrl: "https://www.cricbuzz.com/cricket-stats",
  },
  {
    id: 37,
    title: "Lowest completed Test innings total",
    value: "26",
    holder: "New Zealand",
    country: "New Zealand",
    categories: ["International", "Historic", "Unbelievable"],
    format: "Test",
    type: "Team",
    competition: "New Zealand vs England",
    year: "1955",
    detail:
      "New Zealand were dismissed for 26 at Auckland.",
    source: "Cricbuzz Statistics",
    sourceUrl: "https://www.cricbuzz.com/cricket-stats",
  },
  {
    id: 38,
    title: "Highest ODI team total",
    value: "498/4",
    holder: "England",
    country: "England",
    categories: ["International"],
    format: "ODI",
    type: "Team",
    competition: "England vs Netherlands",
    year: "2022",
    detail:
      "England scored 498/4 in Amstelveen, setting the men's ODI team-total record.",
    source: "Cricbuzz Statistics",
    sourceUrl: "https://www.cricbuzz.com/cricket-stats",
  },
  {
    id: 39,
    title: "Highest successful ODI run chase",
    value: "438/9",
    holder: "South Africa",
    country: "South Africa",
    categories: ["International", "Unbelievable"],
    format: "ODI",
    type: "Team",
    competition: "South Africa vs Australia",
    year: "2006",
    detail:
      "South Africa chased 434 against Australia in the famous Johannesburg match.",
    source: "Cricbuzz Statistics",
    sourceUrl: "https://www.cricbuzz.com/cricket-stats",
  },
  {
    id: 40,
    title: "Highest ODI partnership",
    value: "372 runs",
    holder: "Chris Gayle & Marlon Samuels",
    country: "West Indies",
    categories: ["International"],
    format: "ODI",
    type: "Partnership",
    competition: "West Indies vs Zimbabwe",
    year: "2015",
    detail:
      "Gayle and Samuels put together 372 runs for the second wicket in the 2015 World Cup.",
    source: "Cricbuzz Statistics",
    sourceUrl: "https://www.cricbuzz.com/cricket-stats",
  },
  {
    id: 41,
    title: "Highest Test partnership",
    value: "624 runs",
    holder: "Kumar Sangakkara & Mahela Jayawardene",
    country: "Sri Lanka",
    categories: ["International", "Unbelievable"],
    format: "Test",
    type: "Partnership",
    competition: "Sri Lanka vs South Africa",
    year: "2006",
    detail:
      "The pair recorded a 624-run partnership for the third wicket in Colombo.",
    source: "Cricbuzz Statistics",
    sourceUrl: "https://www.cricbuzz.com/cricket-stats",
  },

  // --------------------------------------------------
  // FIELDING AND ALL-ROUNDERS
  // --------------------------------------------------

  {
    id: 42,
    title: "Most Test catches by a non-wicketkeeper",
    value: "210",
    holder: "Rahul Dravid",
    country: "India",
    categories: ["International"],
    format: "Test",
    type: "Fielding",
    competition: "Men's Test cricket",
    year: "2012",
    detail:
      "Dravid finished his Test career with 210 catches as a fielder.",
    source: "Cricbuzz Statistics",
    sourceUrl: "https://www.cricbuzz.com/cricket-stats",
  },
  {
    id: 43,
    title: "Most Test matches played",
    value: "200",
    holder: "Sachin Tendulkar",
    country: "India",
    categories: ["International", "Historic"],
    format: "Test",
    type: "Milestone",
    competition: "Men's Test cricket",
    year: "2013",
    detail:
      "Tendulkar played 200 Test matches, the most by any men's cricketer.",
    source: "BCCI Statistics",
    sourceUrl: "https://live-bccitv.epicon.in/stats/test?platform=international&type=men",
  },
  {
    id: 44,
    title: "Most men's ODI matches played",
    value: "463",
    holder: "Sachin Tendulkar",
    country: "India",
    categories: ["International", "Historic"],
    format: "ODI",
    type: "Milestone",
    competition: "Men's ODI cricket",
    year: "2012",
    detail:
      "Tendulkar appeared in 463 men's ODI matches.",
    source: "ICC",
    sourceUrl: "https://www.icc-cricket.com/news/virat-kohli-scales-another-remarkable-odi-record",
  },

  // --------------------------------------------------
  // HISTORIC FIRSTS
  // --------------------------------------------------

  {
    id: 45,
    title: "First men's Test match",
    value: "1877",
    holder: "Australia vs England",
    country: "Australia / England",
    categories: ["Historic", "International"],
    format: "Test",
    type: "Milestone",
    competition: "Melbourne Cricket Ground",
    year: "1877",
    detail:
      "The first officially recognised men's Test match was played at the MCG.",
    source: "ICC",
    sourceUrl: "https://www.icc-cricket.com/",
  },
  {
    id: 46,
    title: "First men's ODI match",
    value: "1971",
    holder: "Australia vs England",
    country: "Australia / England",
    categories: ["Historic", "International"],
    format: "ODI",
    type: "Milestone",
    competition: "Melbourne Cricket Ground",
    year: "1971",
    detail:
      "The first men's ODI was played after a Test match was abandoned due to rain.",
    source: "ICC",
    sourceUrl: "https://www.icc-cricket.com/",
  },
  {
    id: 47,
    title: "First men's T20 international",
    value: "2005",
    holder: "Australia vs New Zealand",
    country: "Australia / New Zealand",
    categories: ["Historic", "International"],
    format: "T20I",
    type: "Milestone",
    competition: "Auckland",
    year: "2005",
    detail:
      "Australia and New Zealand played the first men's T20 international.",
    source: "ICC",
    sourceUrl: "https://www.icc-cricket.com/",
  },
  {
    id: 48,
    title: "First women's Test match",
    value: "1934",
    holder: "England vs Australia",
    country: "England / Australia",
    categories: ["Historic", "Women's Cricket"],
    format: "Test",
    type: "Milestone",
    competition: "Brisbane",
    year: "1934",
    detail:
      "England and Australia played the first women's Test match.",
    source: "ICC",
    sourceUrl: "https://www.icc-cricket.com/",
  },
  {
    id: 49,
    title: "First women's ODI match",
    value: "1973",
    holder: "England vs International XI",
    country: "England",
    categories: ["Historic", "Women's Cricket"],
    format: "ODI",
    type: "Milestone",
    competition: "Women's Cricket World Cup",
    year: "1973",
    detail:
      "The inaugural Women's Cricket World Cup was held two years before the first men's ODI World Cup.",
    source: "ICC",
    sourceUrl: "https://www.icc-cricket.com/",
  },

  // --------------------------------------------------
  // UNBELIEVABLE CRICKET MOMENTS
  // --------------------------------------------------

  {
    id: 50,
    title: "Six sixes in one over in an ODI",
    value: "36 runs",
    holder: "Herschelle Gibbs",
    country: "South Africa",
    categories: ["Unbelievable", "Historic"],
    format: "ODI",
    type: "Batting",
    competition: "South Africa vs Netherlands",
    year: "2007",
    detail:
      "Gibbs became the first player to hit six sixes in an over in international cricket.",
    source: "ICC",
    sourceUrl: "https://www.icc-cricket.com/",
  },
  {
    id: 51,
    title: "Six sixes in one over in a T20 World Cup",
    value: "36 runs",
    holder: "Yuvraj Singh",
    country: "India",
    categories: ["Unbelievable", "World Cups"],
    format: "T20I",
    type: "Batting",
    competition: "India vs England",
    year: "2007",
    detail:
      "Yuvraj hit Stuart Broad for six consecutive sixes during the inaugural T20 World Cup.",
    source: "ICC",
    sourceUrl: "https://www.icc-cricket.com/",
  },
  {
    id: 52,
    title: "Fastest men's T20I fifty",
    value: "9 balls",
    holder: "Dipendra Singh Airee",
    country: "Nepal",
    categories: ["Unbelievable", "International"],
    format: "T20I",
    type: "Batting",
    competition: "Nepal vs Mongolia",
    year: "2023",
    detail:
      "Airee reached his half-century in only nine balls during the Asian Games.",
    source: "ICC",
    sourceUrl: "https://www.icc-cricket.com/",
  },
  {
    id: 53,
    title: "Most wickets in a Test innings by one bowler",
    value: "10 wickets",
    holder: "Jim Laker",
    country: "England",
    categories: ["Unbelievable", "Historic"],
    format: "Test",
    type: "Bowling",
    competition: "England vs Australia",
    year: "1956",
    detail:
      "Laker took all ten wickets in Australia's second innings after taking nine in the first innings.",
    source: "MCC",
    sourceUrl: "https://www.lords.org/",
  },
    {
    id: 54,
    title: "Fastest to 15,000 ODI runs",
    value: "315 innings",
    holder: "Virat Kohli",
    country: "India",
    categories: ["International"],
    format: "ODI",
    type: "Milestone",
    competition: "Men's ODI cricket",
    year: "2023",
    detail:
      "Kohli became the fastest batter to reach 15,000 ODI runs.",
    source: "ICC",
    sourceUrl: "https://www.icc-cricket.com/",
  },
  {
    id: 55,
    title: "Most runs in an IPL season",
    value: "973",
    holder: "Virat Kohli",
    country: "India",
    categories: ["Franchise"],
    format: "T20",
    type: "Batting",
    competition: "Royal Challengers Bengaluru — IPL 2016",
    year: "2016",
    detail:
      "Kohli scored 973 runs, including four centuries, in the 2016 IPL season.",
    source: "IPL",
    sourceUrl: "https://www.iplt20.com/",
  },
  {
    id: 56,
    title: "Most runs in a men's T20 World Cup career",
    value: "1,292",
    holder: "Virat Kohli",
    country: "India",
    categories: ["World Cups", "International"],
    format: "T20I",
    type: "Batting",
    competition: "Men's T20 World Cup",
    year: "2024",
    detail:
      "Kohli finished his T20 World Cup career as the tournament's leading run-scorer.",
    source: "ICC",
    sourceUrl: "https://www.icc-cricket.com/",
  },
  {
    id: 57,
    title: "Most runs in a single men's T20 World Cup edition",
    value: "319",
    holder: "Virat Kohli",
    country: "India",
    categories: ["World Cups"],
    format: "T20I",
    type: "Batting",
    competition: "2014 Men's T20 World Cup",
    year: "2014",
    detail:
      "Kohli scored 319 runs during the 2014 tournament.",
    source: "ICC",
    sourceUrl: "https://www.icc-cricket.com/",
  },
  {
    id: 58,
    title: "Most Test double centuries by an Indian",
    value: "7",
    holder: "Virat Kohli",
    country: "India",
    categories: ["International", "Historic"],
    format: "Test",
    type: "Batting",
    competition: "Men's Test cricket",
    year: "2019",
    detail:
      "Kohli holds the Indian record for the most Test double centuries.",
    source: "ICC",
    sourceUrl: "https://www.icc-cricket.com/",
  },
  {
    id: 59,
    title: "Highest Test score by an Indian captain",
    value: "254*",
    holder: "Virat Kohli",
    country: "India",
    categories: ["International", "Historic"],
    format: "Test",
    type: "Batting",
    competition: "India vs South Africa",
    year: "2019",
    detail:
      "Kohli scored an unbeaten 254 against South Africa in Pune.",
    source: "ICC",
    sourceUrl: "https://www.icc-cricket.com/",
  },
  {
    id: 60,
    title: "Most Player of the Tournament awards in men's T20 World Cups",
    value: "2",
    holder: "Virat Kohli",
    country: "India",
    categories: ["World Cups", "International"],
    format: "T20I",
    type: "Milestone",
    competition: "2014 and 2016 Men's T20 World Cups",
    year: "2016",
    detail:
      "Kohli won the award in two consecutive T20 World Cup editions.",
    source: "ICC",
    sourceUrl: "https://www.icc-cricket.com/",
  },
 {
  id: 61,
  title: "Most ODI runs in run-chases",
  value: "8,741 runs",
  holder: "Virat Kohli",
  country: "India",
  categories: ["International", "Unbelievable"],
  format: "ODI",
  type: "Batting",
  competition: "Men's ODI Cricket",
  year: "2026",
  detail:
    "Kohli surpassed Sachin Tendulkar's 8,720 runs to become the highest run-scorer in ODI run-chases. He reached 8,741 runs in 169 innings, with 30 centuries and 46 half-centuries.",
  source: "India Today",
  sourceUrl:
    "https://www.indiatoday.in/sports/cricket/story/virat-kohli-surpasses-sachin-tendulkar-most-runs-batting-chasing-odi-nz-vs-ind-3032129-2026-11-04",
},
{
  id: 62,
  title: "Most runs in an IPL season",
  value: "973 runs",
  holder: "Virat Kohli",
  country: "India",
  categories: ["Franchise", "Unbelievable"],
  format: "T20",
  type: "Batting",
  competition: "Royal Challengers Bangalore",
  year: "2016",
  detail:
    "Kohli scored 973 runs in the 2016 IPL season, including four centuries. This remains the highest individual run tally in a single IPL season.",
  source: "IPL Records Archive",
  sourceUrl: "https://www.ipl.com/records/ipl",
},
{
  id: 63,
  title: "Most Test wins as India captain",
  value: "40 wins",
  holder: "Virat Kohli",
  country: "India",
  categories: ["International", "Historic"],
  format: "Test",
  type: "Team",
  competition: "India Test Cricket",
  year: "2022",
  detail:
    "Kohli led India to 40 Test victories in 68 matches as captain, making him India's most successful Test captain by wins.",
  source: "ICC",
  sourceUrl:
    "https://www.icc-cricket.com/news/the-most-successful-india-test-captain-ever-the-stats-behind-virat-kohlis-historic-reign",
},
{
  id: 64,
  title: "Fastest to 15,000 ODI runs",
  value: "315 innings",
  holder: "Virat Kohli",
  country: "India",
  categories: ["International", "Historic"],
  format: "ODI",
  type: "Milestone",
  competition: "Men's ODI Cricket",
  year: "2026",
  detail:
    "Kohli became the fastest batter to reach 15,000 men's ODI runs, achieving the milestone in 315 innings.",
  source: "ICC",
  sourceUrl:
    "https://www.icc-cricket.com/news/virat-kohli-scales-another-remarkable-odi-record",
},
{
  id: 65,
  title: "First batter to score 13,000 ODI runs at No. 3",
  value: "13,000+ runs",
  holder: "Virat Kohli",
  country: "India",
  categories: ["International", "Historic"],
  format: "ODI",
  type: "Milestone",
  competition: "Men's ODI Cricket",
  year: "2026",
  detail:
    "Kohli became the first batter in men's ODI history to cross 13,000 runs while batting at number three.",
  source: "Mint",
  sourceUrl:
    "https://www.livemint.com/sports/cricket-news/virat-kohli-turns-38-5-records-he-broke-many-once-held-by-sachin-tendulkar-11793863015553.html",
},
{
  id: 66,
  title: "Most runs in women's international cricket",
  value: "10,880 runs",
  holder: "Smriti Mandhana",
  country: "India",
  categories: ["International", "Women's Cricket"],
  format: "Multi-format",
  type: "Batting",
  competition: "Women's International Cricket",
  year: "2026",
  detail:
    "Smriti Mandhana surpassed Mithali Raj to become the leading run-scorer in women's international cricket across all formats.",
  source: "ICC",
  sourceUrl:
    "https://www.icc-cricket.com/news/mandhana-smashes-multiple-records-with-spectacular-ton",
},
{
  id: 67,
  title: "Most centuries in a Women's World Cup edition",
  value: "6 centuries",
  holder: "Australia",
  country: "Australia",
  categories: ["World Cups", "Women's Cricket"],
  format: "ODI",
  type: "Team",
  competition: "Women's Cricket World Cup",
  year: "2025",
  detail:
    "Australia's batters scored six centuries during the 2025 Women's Cricket World Cup, the most by a team in a single edition.",
  source: "ICC",
  sourceUrl:
    "https://www.icc-cricket.com/tournaments/womens-cricket-worldcup-2025/news/batters-dominate-record-breaking-women-s-world-cup",
},
{
  id: 68,
  title: "Highest successful run chase in IPL history",
  value: "265/4",
  holder: "Punjab Kings",
  country: "India",
  categories: ["Franchise", "Unbelievable"],
  format: "T20",
  type: "Team",
  competition: "IPL",
  year: "2026",
  detail:
    "Punjab Kings chased down 265 against Delhi Capitals, setting the highest successful run chase in IPL history.",
  source: "IPL Official",
  sourceUrl:
    "https://www.iplt20.com/news/article/tata-ipl-2026-match-35-dc-v-pbks-match-report",
},
{
  id: 69,
  title: "Australia's highest women's ODI run-scorer",
  value: "4,852 runs",
  holder: "Ellyse Perry",
  country: "Australia",
  categories: ["Women's Cricket", "Historic"],
  format: "ODI",
  type: "All-rounder",
  competition: "Australia Women's Cricket",
  year: "2026",
  detail:
    "Ellyse Perry moved past Belinda Clark and Karen Rolton to become Australia's leading women's ODI run-scorer.",
  source: "ICC",
  sourceUrl:
    "https://www.icc-cricket.com/tournaments/icc-womens-championship/news/perry-s-dambulla-ton-rewrites-australian-record-books",
},
{
  id: 70,
  title: "Fastest to 5,000 women's ODI runs",
  value: "112 innings",
  holder: "Smriti Mandhana",
  country: "India",
  categories: ["Women's Cricket", "Historic"],
  format: "ODI",
  type: "Milestone",
  competition: "Women's ODI Cricket",
  year: "2025",
  detail:
    "Smriti Mandhana became the fastest and youngest batter to reach 5,000 runs in women's ODI cricket.",
  source: "ICC",
  sourceUrl:
    "https://www.icc-cricket.com/tournaments/icc-womens-championship/news/records-shattered-in-india-s-cwc25-total-against-australia",
},
{
  id: 71,
  title: "Fastest men's T20I century",
  value: "27 balls",
  holder: "Sahil Chauhan",
  country: "Estonia",
  categories: ["International", "Unbelievable"],
  format: "T20I",
  type: "Batting",
  competition: "Estonia vs Cyprus",
  year: "2024",
  detail:
    "Sahil Chauhan smashed a 27-ball century against Cyprus, setting the men's T20 International record for the fastest hundred.",
  source: "ZAP Cricket",
  sourceUrl:
    "https://www.zapcricket.com/blogs/newsroom/fastest-century-cricket-history",
},
{
  id: 72,
  title: "Most catches in Test cricket",
  value: "226 catches",
  holder: "Steve Smith",
  country: "Australia",
  categories: ["International", "Unbelievable"],
  format: "Test",
  type: "Fielding",
  competition: "Men's Test Cricket",
  year: "2026",
  detail:
    "Steve Smith leads the all-time list of catches taken by a non-wicketkeeper in men's Test cricket.",
  source: "ACS Records",
  sourceUrl:
    "https://stats.acscricket.com/Records/Test/Overall/Fielding/Most_Catches_by_Fielder_in_a_Career.html",
},
{
  id: 73,
  title: "Most catches in ODI cricket",
  value: "218 catches",
  holder: "Mahela Jayawardene",
  country: "Sri Lanka",
  categories: ["International", "Historic"],
  format: "ODI",
  type: "Fielding",
  competition: "Men's ODI Cricket",
  year: "2015",
  detail:
    "Mahela Jayawardene holds the record for the most catches by a non-wicketkeeper in men's ODI cricket.",
  source: "ESPNcricinfo Records",
  sourceUrl:
    "https://www.espncricinfo.com/records",
},
{
  id: 74,
  title: "Most international catches by an Indian fielder",
  value: "344 catches",
  holder: "Virat Kohli",
  country: "India",
  categories: ["International", "Unbelievable"],
  format: "Multi-format",
  type: "Fielding",
  competition: "International Cricket",
  year: "2026",
  detail:
    "Virat Kohli became India's leading non-wicketkeeper fielder for international catches, combining his Test, ODI and T20I records.",
  source: "SportsAdda",
  sourceUrl:
    "https://www.sportsadda.asia/cricket/features/most-catches-in-international-cricket/",
},
{
  id: 75,
  title: "Most catches in T20I cricket",
  value: "86 catches",
  holder: "David Miller",
  country: "South Africa",
  categories: ["International", "Unbelievable"],
  format: "T20I",
  type: "Fielding",
  competition: "Men's T20 International Cricket",
  year: "2026",
  detail:
    "David Miller leads the men's T20I non-wicketkeeper fielding catches chart.",
  source: "ZAP Cricket",
  sourceUrl:
    "https://www.zapcricket.com/blogs/newsroom/most-catches-in-cricket",
},
{
  id: 76,
  title: "Most Test catches by an Indian fielder",
  value: "210 catches",
  holder: "Rahul Dravid",
  country: "India",
  categories: ["International", "Historic"],
  format: "Test",
  type: "Fielding",
  competition: "India Test Cricket",
  year: "2012",
  detail:
    "Rahul Dravid finished his Test career with 210 catches as a non-wicketkeeper, one of the greatest fielding records in Indian cricket.",
  source: "ACS Records",
  sourceUrl:
    "https://stats.acscricket.com/Records/Test/Overall/Fielding/Most_Catches_by_Fielder_in_a_Career.html",
},
{
  id: 77,
  title: "Most catches in a single ODI World Cup edition",
  value: "13 catches",
  holder: "Joe Root",
  country: "England",
  categories: ["World Cups", "Fielding"],
  format: "ODI",
  type: "Fielding",
  competition: "Men's ODI World Cup",
  year: "2019",
  detail:
    "Joe Root took 13 catches during the 2019 Men's Cricket World Cup, setting the record for most catches by a fielder in one edition.",
  source: "ICC",
  sourceUrl:
    "https://www.icc-cricket.com/",
},
];

const sourceDate = "25 December 2026";

export default function RecordsPage() {
  const [category, setCategory] = useState("All Records");
  const [format, setFormat] = useState("All Formats");
  const [recordType, setRecordType] = useState("All Types");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const [surpriseId, setSurpriseId] = useState(52);

  const filteredRecords = useMemo(() => {
    const query = search.trim().toLowerCase();

    return records.filter((record) => {
      const matchesCategory =
        category === "All Records" ||
        record.categories.includes(category);

      const matchesFormat =
        format === "All Formats" ||
        record.format === format ||
        (format === "Multi-format" && record.format === "Multi-format");

      const matchesType =
        recordType === "All Types" ||
        record.type === recordType;

      const searchableText = [
        record.title,
        record.value,
        record.holder,
        record.country,
        record.detail,
        record.category,
        ...record.categories,
        record.format,
        record.type,
        record.competition,
        record.year,
      ]
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        !query || searchableText.includes(query);

      return (
        matchesCategory &&
        matchesFormat &&
        matchesType &&
        matchesSearch
      );
    });
  }, [category, format, recordType, search]);

  const featuredRecord = records.find((record) => record.id === 2);
  const surpriseRecord =
    records.find((record) => record.id === surpriseId) || records[0];

  const showSurprise = () => {
    const available = records.filter(
      (record) => record.id !== surpriseId
    );

    const next =
      available[Math.floor(Math.random() * available.length)];

    setSurpriseId(next.id);
    setExpandedId(next.id);
    setCategory("All Records");
    setFormat("All Formats");
    setRecordType("All Types");
    setSearch("");
  };

  const resetFilters = () => {
    setCategory("All Records");
    setFormat("All Formats");
    setRecordType("All Types");
    setSearch("");
    setExpandedId(null);
  };

  return (
    <main className="records-page">
      {/* HERO */}
      <section className="records-hero">
        <div className="records-hero-content">
          <span className="records-eyebrow">
            THE WORLD OF CRICKET
          </span>

          <h1>
            Records <span>&</span> Facts.
          </h1>

          <p>
            Extraordinary numbers. Unforgettable performances.
            The stories behind cricket's greatest achievements.
          </p>

          <div className="records-hero-stats">
            <div>
              <strong>{records.length}+</strong>
              <span>Curated records</span>
            </div>

            <div>
              <strong>All</strong>
              <span>Major formats</span>
            </div>

            <div>
              <strong>Every</strong>
              <span>Cricket era</span>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURED RECORD */}
      <section className="records-featured">
        <div className="records-featured-content">
          <span className="records-eyebrow">
            THE RECORD THAT STANDS ALONE
          </span>

          <h2>100 international centuries.</h2>

          <p>
            One hundred international hundreds. An achievement
            that defines an era of cricket.
          </p>

          <div className="records-featured-holder">
            <strong>{featuredRecord.holder}</strong>
            <span>{featuredRecord.country}</span>
          </div>

          <a
            href={featuredRecord.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="records-source-link"
          >
            Explore the source ↗
          </a>
        </div>

        <div className="records-featured-number">100</div>
      </section>

      {/* SURPRISE RECORD */}
      <section className="records-surprise">
        <div>
          <span className="records-eyebrow">
            CRICKET KNOWLEDGE CHALLENGE
          </span>

          <h2>Did you know?</h2>

          <p>
            {surpriseRecord.title}: {surpriseRecord.value}
          </p>

          <strong>{surpriseRecord.holder}</strong>
        </div>

        <button
          type="button"
          onClick={showSurprise}
          className="records-surprise-button"
        >
          <span>↻</span> Surprise me
        </button>
      </section>

      {/* RECORD EXPLORER */}
      <section className="records-explorer">
        <div className="records-section-heading">
          <div>
            <span className="records-eyebrow">
              EXPLORE THE NUMBERS
            </span>

            <h2>
              Cricket Records<span>.</span>
            </h2>

            <p>
              Explore legendary achievements from every corner
              of the game.
            </p>
          </div>

          <span className="records-result-count">
            {filteredRecords.length} of {records.length} records
          </span>
        </div>

        {/* SEARCH */}
        <input
          className="records-search"
          type="search"
          placeholder="Search players, teams, records, competitions..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />

        {/* CATEGORY FILTER */}
        <div className="records-filter-label">
          CATEGORIES
        </div>

        <div className="records-filter-list">
          {categories.map((item) => (
            <button
              type="button"
              key={item}
              className={category === item ? "active" : ""}
              onClick={() => setCategory(item)}
            >
              {item}
            </button>
          ))}
        </div>

        {/* FORMAT FILTER */}
        <div className="records-filter-label">
          FORMAT
        </div>

        <div className="records-filter-list records-format-list">
          {formats.map((item) => (
            <button
              type="button"
              key={item}
              className={format === item ? "active" : ""}
              onClick={() => setFormat(item)}
            >
              {item}
            </button>
          ))}
        </div>

        {/* RECORD TYPE FILTER */}
        <div className="records-filter-label">
          RECORD TYPE
        </div>

        <div className="records-filter-list">
          {recordTypes.map((item) => (
            <button
              type="button"
              key={item}
              className={recordType === item ? "active" : ""}
              onClick={() => setRecordType(item)}
            >
              {item}
            </button>
          ))}
        </div>

        {/* RESET */}
        <div className="records-filter-actions">
          <button
            type="button"
            onClick={resetFilters}
            className="records-reset-button"
          >
            Reset all filters
          </button>
        </div>

        {/* RECORD CARDS */}
        <div className="records-grid">
          {filteredRecords.map((record) => {
            const expanded = expandedId === record.id;

            return (
              <article
                className={`record-card ${expanded ? "record-card-expanded" : ""}`}
                key={record.id}
              >
                <div className="record-card-top">
                  <span>{record.categories[0]}</span>
                  <span>{record.format}</span>
                </div>

                <h3>{record.title}</h3>

                <strong className="record-value">
                  {record.value}
                </strong>

                <div className="record-holder">
                  {record.holder}
                </div>

                <div className="record-country">
                  {record.country}
                </div>

                <p>{record.detail}</p>

                <div className="record-card-footer">
                  <span>{record.year}</span>
                  <span>{record.competition}</span>
                </div>

                <button
                  type="button"
                  className="record-details-button"
                  onClick={() =>
                    setExpandedId(expanded ? null : record.id)
                  }
                >
                  {expanded ? "Hide details −" : "More details +"}
                </button>

                {expanded && (
                  <div className="record-expanded-details">
                    <div>
                      <span>RECORD TYPE</span>
                      <strong>{record.type}</strong>
                    </div>

                    <div>
                      <span>COMPETITION</span>
                      <strong>{record.competition}</strong>
                    </div>

                    <div>
                      <span>COUNTRY</span>
                      <strong>{record.country}</strong>
                    </div>

                    <div>
                      <span>RECORD YEAR</span>
                      <strong>{record.year}</strong>
                    </div>

                    <a
                      href={record.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="records-source-link"
                    >
                      Source: {record.source} ↗
                    </a>
                  </div>
                )}
              </article>
            );
          })}
        </div>

        {/* EMPTY STATE */}
        {filteredRecords.length === 0 && (
          <div className="records-empty">
            <h3>No records found.</h3>

            <p>
              Try another player, competition or filter.
            </p>

            <button
              type="button"
              onClick={resetFilters}
            >
              Clear filters
            </button>
          </div>
        )}
      </section>

      {/* FOOTER NOTE */}
      <section className="records-disclaimer">
        <strong>About this collection</strong>

        <p>
          This is a curated collection of notable cricket
          achievements, not a complete statistical database.
          Some active-player and franchise records can change
          as new matches are played. Check the linked source
          for the latest official figures.
        </p>

        <span>
          Collection checked: {sourceDate}
        </span>
      </section>
    </main>
  );
}
