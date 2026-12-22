import type { GenreTag, Song } from '@/types/song';
import { SEED_ARTIST_METADATA } from './seedArtistMetadata';

export interface ArtistNode {
  name: string;
  nameKo: string;
  nameEn: string;
  genre: GenreTag;
  coverUrl: string;
  trackCount: number;
  bpm130_180Count: number;
  related: string[];
}

/**
 * Curated Spotify-style artist similarity graph across all 4 genres (`band`, `kpop`, `rock`, `hiphop`).
 * Selecting any artist reveals its connected cluster of stylistically similar artists.
 */
export const ARTIST_SIMILARITY_CLUSTERS: Record<string, string[]> = {
  // === BAND ===
  'DAY6': ['루시', 'QWER', '엔플라잉', '엑스디너리 히어로즈', '원위', 'FT아일랜드', '씨엔블루', '더 로즈'],
  'QWER': ['DAY6', '루시', '터치드', '유다빈밴드', '드래곤포니', '페퍼톤스', '엔플라잉', '롤링쿼츠'],
  '루시': ['DAY6', 'QWER', '페퍼톤스', '터치드', '유다빈밴드', '소란', '원위', '호피폴라'],
  '실리카겔': ['잔나비', '새소년', '혁오', '한로로', 'SURL', '나상현씨밴드', '라쿠나', '글렌체크'],
  '잔나비': ['실리카겔', '혁오', '검정치마', '산울림', '들국화', '브로콜리너마저', '언니네 이발관', '델리스파이스'],
  '엔플라잉': ['DAY6', 'FT아일랜드', '씨엔블루', 'QWER', '루시', '엑스디너리 히어로즈', '원위', '딕펑스'],
  '터치드': ['유다빈밴드', '루시', 'QWER', '드래곤포니', '데이브레이크', '몽니', '국카스텐', '자우림'],
  '유다빈밴드': ['터치드', '루시', 'QWER', '페퍼톤스', '소란', '드래곤포니', '나상현씨밴드', '극동아시아타이거즈'],
  '페퍼톤스': ['루시', '소란', '유다빈밴드', '데이브레이크', '솔루션스', '글렌체크', '스텔라장', '브로콜리너마저'],
  '소란': ['페퍼톤스', '데이브레이크', '10CM', '딕펑스', '루시', '나상현씨밴드', '유다빈밴드'],
  '한로로': ['실리카겔', '새소년', '유다빈밴드', '터치드', '보수동쿨러', '세이수미', '검정치마', '더 발룬티어스'],
  '혁오': ['검정치마', '잔나비', '실리카겔', '새소년', '카더가든', '장기하와 얼굴들', 'wave to earth', 'SURL'],
  '새소년': ['실리카겔', '혁오', '한로로', '더 발룬티어스', '백예린', 'SURL', '보수동쿨러'],
  '드래곤포니': ['터치드', '유다빈밴드', '루시', 'QWER', '실리카겔', 'SURL', '나상현씨밴드'],
  '엑스디너리 히어로즈': ['DAY6', '엔플라잉', '원위', '드림캐쳐', 'QWER', '루시'],
  '극동아시아타이거즈': ['크라잉넛', '노브레인', '유다빈밴드', '나상현씨밴드', '보수동쿨러', '전기뱀장어', '세이수미'],
  '언니네 이발관': ['델리스파이스', '브로콜리너마저', '검정치마', '잔나비', '산울림', '실리카겔'],
  '델리스파이스': ['언니네 이발관', '브로콜리너마저', '크라잉넛', '산울림', '페퍼톤스', '장기하와 얼굴들'],
  '글렌체크': ['솔루션스', '실리카겔', '아도이', '페퍼톤스', '클래지콰이', '롤러코스터'],

  // === K-POP ===
  'NewJeans': ['아일릿', 'LE SSERAFIM', 'IVE', 'aespa', '리센느', '키스오브라이프', '투어스', '보이넥스트도어'],
  '아일릿': ['NewJeans', '리센느', '투어스', '피프티피프티', 'IVE', 'LE SSERAFIM', 'STAYC', '프로미스나인'],
  '리센느': ['아일릿', '피프티피프티', '트리플에스', '키스오브라이프', 'STAYC', 'NewJeans', '우아', '하이키'],
  'aespa': ['IVE', 'LE SSERAFIM', '(여자)아이들', 'ITZY', '엔믹스', '베이비몬스터', 'BLACKPINK', '키스오브라이프'],
  'IVE': ['aespa', 'LE SSERAFIM', 'NewJeans', 'STAYC', '아일릿', '프로미스나인', '아이즈원', '권은비'],
  'LE SSERAFIM': ['NewJeans', 'IVE', 'aespa', '아일릿', '키스오브라이프', '(여자)아이들', '아이즈원', '최예나'],
  '투어스': ['보이넥스트도어', '라이즈', '제로베이스원', '세븐틴', '아일릿', '플레이브', '엔시티 위시'],
  '보이넥스트도어': ['투어스', '라이즈', '제로베이스원', '지코', '세븐틴', '플레이브', '엔하이픈'],
  '라이즈': ['보이넥스트도어', '투어스', '제로베이스원', 'NCT 127', 'NCT DREAM', '샤이니', 'EXO'],
  '세븐틴': ['투어스', '보이넥스트도어', '방탄소년단', 'Stray Kids', '투모로우바이투게더', 'ENHYPEN', 'NCT DREAM'],
  '방탄소년단': ['세븐틴', 'Stray Kids', '투모로우바이투게더', 'ENHYPEN', 'ATEEZ', '정국', '빅뱅'],
  'Stray Kids': ['ATEEZ', 'ENHYPEN', '투모로우바이투게더', '세븐틴', '방탄소년단', '더보이즈', '몬스타엑스'],
  '투모로우바이투게더': ['ENHYPEN', '보이넥스트도어', '투어스', '세븐틴', 'Stray Kids', '방탄소년단', '플레이브'],
  'TWICE': ['레드벨벳', 'BLACKPINK', '여자친구', '오마이걸', 'ITZY', 'STAYC', '소녀시대', '카라'],
  'BLACKPINK': ['2NE1', 'aespa', '제니', '로제', '베이비몬스터', '(여자)아이들', 'LE SSERAFIM', '빅뱅'],
  '소녀시대': ['카라', '원더걸스', '티아라', 'f(x)', '에이핑크', '걸스데이', '태연', 'TWICE'],
  '카라': ['소녀시대', '티아라', '레인보우', '걸스데이', '씨스타', '원더걸스', '오렌지캬라멜', '인피니트'],
  '빅뱅': ['2NE1', '지드래곤', '태양', '블락비', '위너', '아이콘', '샤이니', '방탄소년단'],
  '샤이니': ['EXO', '인피니트', '하이라이트', '슈퍼주니어', '동방신기', '라이즈', 'f(x)', '태민'],
  '아이유': ['태연', '볼빨간사춘기', 'AKMU', '백예린', '청하', '선미', '로제', '정은지'],
  '플레이브': ['투어스', '보이넥스트도어', '제로베이스원', '세븐틴', '투모로우바이투게더', 'QWER', 'DAY6'],
  '드림캐쳐': ['엔믹스', '최예나', 'ATEEZ', '엑스디너리 히어로즈', 'QWER', '유니스'],

  // === ROCK ===
  '국카스텐': ['쏜애플', '넬', '윤도현밴드', '자우림', '체리필터', '로맨틱펀치', '피아', '시나위'],
  '쏜애플': ['국카스텐', '넬', '실리카겔', '터치드', '로맨틱펀치', '브로큰 발렌타인', '자우림'],
  '크라잉넛': ['노브레인', '극동아시아타이거즈', '갤럭시 익스프레스', '레이지본', '타카피', '로맨틱펀치', '자우림'],
  '노브레인': ['크라잉넛', '극동아시아타이거즈', '갤럭시 익스프레스', '체리필터', '타카피', '레이지본', '윤도현밴드'],
  '자우림': ['체리필터', '국카스텐', '윤도현밴드', '넬', '크라잉넛', '노브레인', '터치드'],
  '체리필터': ['자우림', '로맨틱펀치', '노브레인', '크라잉넛', '트랜스픽션', '익스', '럼블피쉬'],
  '버즈': ['플라워', '야다', '네미시스', '부활', '김경호', '박완규', 'FT아일랜드', '이브'],
  '서태지와 아이들': ['서태지', '넥스트', '신해철', '피아', '크래쉬', '노바소닉', '김사랑'],
  'Green Day': ['Blink-182', 'Sum 41', 'The Offspring', 'My Chemical Romance', 'Simple Plan', 'Fall Out Boy', 'Good Charlotte'],
  'Linkin Park': ['Bring Me The Horizon', 'Muse', 'My Chemical Romance', 'Fall Out Boy', 'Three Days Grace', 'Skillet', 'Papa Roach', 'ONE OK ROCK'],
  'Oasis': ['Blur', 'Coldplay', 'Arctic Monkeys', 'The Strokes', 'The Killers', 'Radiohead', 'Queen', 'U2'],
  'Queen': ['Bon Jovi', 'AC/DC', "Guns N' Roses", 'Oasis', 'Coldplay', 'Muse', 'Aerosmith'],

  // === HIP-HOP ===
  '에픽하이': ['다이나믹 듀오', '리쌍', '프라이머리', '버벌진트', '드렁큰 타이거', '사이먼 도미닉', '지코', '빈지노'],
  '다이나믹 듀오': ['에픽하이', '리쌍', '슈프림팀', '프라이머리', '개코', '최자', '배치기', '지누션'],
  '리쌍': ['다이나믹 듀오', '에픽하이', '드렁큰 타이거', '윤미래', '개리', '프리스타일', 'MC몽', '바비킴'],
  '빈지노': ['더 콰이엇', '도끼', '사이먼 도미닉', '프라이머리', '창모', '코드 쿤스트', '지코', '자이언티'],
  '박재범': ['식케이', 'pH-1', '로꼬', '그레이', '사이먼 도미닉', '코드 쿤스트', '지코', '창모'],
  '창모': ['ASH ISLAND', '릴러말즈', '토일', '호미들', '폴블랑코', '빈지노', '더 콰이엇', '지코'],
  '지코': ['박재범', '크러쉬', '딘', '비오', '이영지', '에픽하이', '다이나믹 듀오', '보이넥스트도어'],
  '이영지': ['지코', '비오', '래원', '미란이', '머쉬베놈', '박재범', '코드 쿤스트', '비비'],
  'Eminem': ['Dr. Dre', '50 Cent', 'Snoop Dogg', 'Kendrick Lamar', 'Kanye West', 'Jay-Z', 'Nas', 'J. Cole'],
  'Kendrick Lamar': ['J. Cole', 'Kanye West', 'Travis Scott', 'Drake', 'Eminem', 'Tyler, The Creator', 'A$AP Rocky', 'Baby Keem'],
  'Travis Scott': ['Playboi Carti', 'Lil Uzi Vert', 'Future', 'Metro Boomin', '21 Savage', 'Don Toliver', 'Yeat', 'Kanye West'],

  // === EDM ===
  'Calvin Harris': ['Avicii', 'Zedd', 'David Guetta', 'Martin Garrix', 'Swedish House Mafia', 'Tiësto', 'Galantis', 'Disclosure'],
  'Avicii': ['Calvin Harris', 'Zedd', 'Martin Garrix', 'Kygo', 'Swedish House Mafia', 'Alan Walker', 'The Chainsmokers', 'Galantis'],
  'Zedd': ['Calvin Harris', 'Avicii', 'Martin Garrix', 'Porter Robinson', 'Madeon', 'The Chainsmokers', 'Marshmello', 'Illenium'],
  'David Guetta': ['Calvin Harris', 'Tiësto', 'Martin Garrix', 'Swedish House Mafia', 'Alan Walker', 'Major Lazer', 'DJ Snake', 'Afrojack'],
  'Martin Garrix': ['Avicii', 'Zedd', 'Calvin Harris', 'Tiësto', 'Hardwell', 'Alan Walker', 'Swedish House Mafia', 'Kygo'],
  'Peggy Gou': ['Fred again..', 'Disclosure', 'Kaytranada', 'Daft Punk', 'Calvin Harris', 'Fisher', 'Dom Dolla', 'John Summit'],
  'Fred again..': ['Peggy Gou', 'Skrillex', 'Disclosure', 'Bicep', 'Kaytranada', 'Jamie xx', 'Sub Focus', 'Chase & Status'],
  'Daft Punk': ['Justice', 'Disclosure', 'Calvin Harris', 'The Chemical Brothers', 'Fatboy Slim', 'Peggy Gou', 'Madeon'],
  'Pendulum': ['Sub Focus', 'Wilkinson', 'Chase & Status', 'Netsky', 'Rudimental', 'Dimension', 'The Prodigy', 'Skrillex'],
  'Sub Focus': ['Wilkinson', 'Dimension', 'Pendulum', 'Chase & Status', 'Netsky', 'Culture Shock', 'Rudimental', 'Kanine'],
  'Alan Walker': ['Marshmello', 'Martin Garrix', 'Avicii', 'Kygo', 'The Chainsmokers', 'Zedd', 'Tiësto'],

  // === POP ===
  'The Weeknd': ['Dua Lipa', 'Bruno Mars', 'Doja Cat', 'Post Malone', 'Charlie Puth', 'Ariana Grande', 'Michael Jackson', 'Daft Punk'],
  'Dua Lipa': ['The Weeknd', 'Sabrina Carpenter', 'Ariana Grande', 'Doja Cat', 'Lady Gaga', 'Charli xcx', 'Carly Rae Jepsen', 'Kylie Minogue'],
  'Bruno Mars': ['The Weeknd', 'Charlie Puth', 'Maroon 5', 'Justin Timberlake', 'Michael Jackson', 'Anderson .Paak', 'Mark Ronson', 'Doja Cat'],
  'Sabrina Carpenter': ['Olivia Rodrigo', 'Chappell Roan', 'Taylor Swift', 'Dua Lipa', 'Ariana Grande', 'Tate McRae', 'Charli xcx'],
  'Olivia Rodrigo': ['Sabrina Carpenter', 'Taylor Swift', 'Chappell Roan', 'Billie Eilish', 'Conan Gray', 'Gracie Abrams', 'Paramore'],
  'Taylor Swift': ['Olivia Rodrigo', 'Sabrina Carpenter', 'Katy Perry', 'Ariana Grande', 'Lady Gaga', 'Carly Rae Jepsen', 'Lorde'],
  'Charlie Puth': ['Bruno Mars', 'Shawn Mendes', 'Justin Bieber', 'Maroon 5', 'The Weeknd', 'Lauv', 'Ed Sheeran'],
  'Lady Gaga': ['Dua Lipa', 'Katy Perry', 'Rihanna', 'Beyoncé', 'Britney Spears', 'Madonna', 'Ariana Grande', 'Charli xcx'],
  'Maroon 5': ['OneRepublic', 'Bruno Mars', 'Charlie Puth', 'Imagine Dragons', 'Coldplay', '5 Seconds of Summer', 'DNCE'],
  'Ariana Grande': ['Dua Lipa', 'The Weeknd', 'Sabrina Carpenter', 'Doja Cat', 'Taylor Swift', 'Justin Bieber', 'Rihanna'],

  // === J-POP ===
  'YOASOBI': ['Mrs. GREEN APPLE', 'Vaundy', 'Ado', 'ZUTOMAYO', 'Yorushika', 'Kenshi Yonezu', 'Official HIGE DANdism', 'imase'],
  'Mrs. GREEN APPLE': ['Official HIGE DANdism', 'Vaundy', 'YOASOBI', 'King Gnu', 'RADWIMPS', 'back number', 'BUMP OF CHICKEN', 'sumika'],
  'Official HIGE DANdism': ['Mrs. GREEN APPLE', 'Vaundy', 'King Gnu', 'back number', 'YOASOBI', 'SEKAI NO OWARI', 'RADWIMPS'],
  'Vaundy': ['Mrs. GREEN APPLE', 'King Gnu', 'Fujii Kaze', 'Kenshi Yonezu', 'YOASOBI', 'imase', 'Official HIGE DANdism'],
  'King Gnu': ['Vaundy', 'Kenshi Yonezu', 'Official HIGE DANdism', 'Mrs. GREEN APPLE', 'RADWIMPS', 'ONE OK ROCK', 'Creepy Nuts'],
  'Kenshi Yonezu': ['Vaundy', 'King Gnu', 'YOASOBI', 'RADWIMPS', 'BUMP OF CHICKEN', 'Ado', 'Yorushika', 'Eve'],
  'Ado': ['YOASOBI', 'ZUTOMAYO', 'Yorushika', 'Kenshi Yonezu', 'LiSA', 'Creepy Nuts', 'Eve', 'tuki.'],
  'ZUTOMAYO': ['Yorushika', 'YOASOBI', 'Ado', 'Vaundy', 'Kenshi Yonezu', 'Eve', 'Tatsuya Kitani'],
  'Yorushika': ['ZUTOMAYO', 'YOASOBI', 'Kenshi Yonezu', 'Ado', 'Aimyon', 'tuki.', 'Mrs. GREEN APPLE'],
  'ONE OK ROCK': ['MY FIRST STORY', 'UVERworld', 'MAN WITH A MISSION', 'ELLEGARDEN', 'SPYAIR', 'RADWIMPS', 'King Gnu'],
  'RADWIMPS': ['BUMP OF CHICKEN', 'Mrs. GREEN APPLE', 'ONE OK ROCK', 'Kenshi Yonezu', 'Official HIGE DANdism', 'SEKAI NO OWARI'],
  'SPYAIR': ['ELLEGARDEN', 'KANA-BOON', 'ASIAN KUNG-FU GENERATION', 'BLUE ENCOUNT', 'ONE OK ROCK', 'UVERworld', 'UNISON SQUARE GARDEN'],

  // === EXPANDED VIA LOCAL MLX (gemma4:26b) ===
  // -- BAND --
  "고고스타": ["혁오", "검정치마", "실리카겔", "새소년"],
  "원위": ["DAY6", "엔플라잉", "엑스디너리 히어로즈", "QWER", "유다빈밴드", "터치드"],
  "The Wombats": ["Two Door Cinema Club", "Foals", "Bastille", "Bloc Party", "Kaiser Chiefs", "솔루션스", "글렌체크"],
  "Bloc Party": ["Foals", "Two Door Cinema Club", "Kaiser Chiefs", "The Wombats", "Bastille", "글렌체크"],
  "킹스턴 루디스카": ["장기하와 얼굴들", "산울림", "송골매", "들국화", "더 픽스", "전기뱀장어"],
  "Cage the Elephant": ["Foals", "Bloc Party", "The Wombats", "Two Door Cinema Club", "Kaiser Chiefs", "Bastille"],
  "FT아일랜드": ["DAY6", "엔플라잉", "엑스디너리 히어로즈", "씨엔블루", "QWER", "유다빈밴드"],
  "세이수미": ["wave to earth", "새소년", "검정치마", "혁오", "호피폴라"],
  "Kaiser Chiefs": ["The Wombats", "Bloc Party", "Two Door Cinema Club", "Foals", "Bastille", "솔루션스"],
  "Two Door Cinema Club": ["The Wombats", "Bloc Party", "Foals", "Kaiser Chiefs", "Bastille", "솔루션스"],
  "나상현씨밴드": ["데이브레이크", "소란", "루시", "페퍼톤스", "SURL", "아도이"],
  "산울림": ["송골매", "들국화", "장기하와 얼굴들", "더 픽스", "검정치마", "혁오"],
  "Foals": ["Bloc Party", "Two Door Cinema Club", "The Wombats", "Kaiser Chiefs", "Bastille", "글렌체크"],
  "버스커 버스커": ["10CM", "AKMU", "볼빨간사춘기", "제이레빗", "안녕바다", "브로콜리너마저"],
  "제이레빗": ["볼빨간사춘기", "AKMU", "스텔라장", "백예린", "10CM", "브로콜리너마저"],
  // -- KPOP --
  "레드벨벳": ["TWICE", "IVE", "NewJeans", "aespa", "오마이걸", "아이즈원"],
  "코요태": ["터보", "클론", "싸이", "이정현"],
  "최예나": ["청하", "선미", "현아", "아이유", "권은비", "STAYC"],
  "B1A4": ["하이라이트", "블락비", "위너", "인피니트", "틴탑"],
  "포미닛": ["2NE1", "소녀시대", "f(x)", "티아라", "걸스데이", "에이핑크"],
  "시크릿": ["티아라", "걸스데이", "레인보우", "에이핑크", "달샤벳", "씨스타"],
  "이정현": ["싸이", "클론", "터보", "코요태"],
  "틴탑": ["B1A4", "블락비", "하이라이트", "인피니트", "SF9", "더보이즈"],
  "STAYC": ["IVE", "NewJeans", "아일릿", "트리플에스", "엔믹스", "LE SSERAFIM"],
  "트리플에스": ["아일릿", "NewJeans", "IVE", "aespa", "STAYC", "아이즈원"],
  "ENHYPEN": ["Stray Kids", "ATEEZ", "세븐틴", "라이즈", "투어스", "NCT DREAM"],
  "제로베이스원": ["ENHYPEN", "라이즈", "투어스", "Stray Kids", "ATEEZ", "NCT DREAM"],
  "SF9": ["더보이즈", "ATEEZ", "Stray Kids", "세븐틴", "몬스타엑스", "아이콘"],
  "달샤벳": ["걸스데이", "씨스타", "레인보우", "에이핑크", "티아라"],
  "터보": ["코요태", "클론", "싸이", "이정현"],
  // -- ROCK --
  "갤럭시 익스프레스": ["크라잉넛", "노브레인", "트랜스픽션", "시나위", "크래쉬"],
  "김사랑": ["넬", "쏜애플", "자우림", "피아", "이브"],
  "로맨틱펀치": ["자우림", "체리필터", "국카스텐", "쏜애플", "레이지본"],
  "Billy Talent": ["Rise Against", "Sum 41", "The Used", "AFI", "Green Day", "Blink-182"],
  "Boys Like Girls": ["Mayday Parade", "Waterparks", "Simple Plan", "Good Charlotte", "Fall Out Boy"],
  "Foo Fighters": ["Green Day", "Oasis", "Blur", "Coldplay", "Muse"],
  "Taking Back Sunday": ["The Used", "My Chemical Romance", "Fall Out Boy", "Pierce the Veil", "Mayday Parade"],
  "The Strokes": ["Arctic Monkeys", "The Hives", "Blur", "Oasis"],
  "Panic! At The Disco": ["Fall Out Boy", "Paramore", "Good Charlotte", "Avril Lavigne", "Blink-182"],
  "Simple Plan": ["Sum 41", "Blink-182", "Good Charlotte", "New Found Glory", "Bowling for Soup"],
  "AFI": ["The Used", "My Chemical Romance", "Rise Against", "Pierce the Veil", "Bring Me The Horizon"],
  "Pierce the Veil": ["Sleeping With Sirens", "The Used", "Waterparks", "Mayday Parade", "Bring Me The Horizon"],
  "Biffy Clyro": ["Muse", "Radiohead", "Arctic Monkeys", "Blur"],
  "The Killers": ["Imagine Dragons", "Coldplay", "Muse", "Arctic Monkeys"],
  "칵스": ["트랜스픽션", "갤럭시 익스프레스", "크라잉넛", "노브레인"],
  // -- HIPHOP --
  "Central Cee": ["Headie One", "Wiley", "Drake", "A$AP Rocky", "Travis Scott"],
  "Lil Uzi Vert": ["Playboi Carti", "Ken Carson", "Yeat", "Baby Keem", "Travis Scott", "Don Toliver"],
  "언에듀케이티드 키드": ["지코", "염따", "창모", "기리보이", "박재범"],
  "Juice WRLD": ["Lil Uzi Vert", "Post Malone", "XXXTENTACION", "Don Toliver"],
  "Post Malone": ["SZA", "Drake", "Juice WRLD", "Travis Scott", "Doja Cat"],
  "블루": ["ASH ISLAND", "식케이", "창모", "릴러말즈", "박재범"],
  "21 Savage": ["Drake", "Metro Boomin", "Future", "J. Cole"],
  "하온": ["비와이", "창모", "키드밀리", "박재범", "pH-1"],
  "A$AP Rocky": ["Tyler, The Creator", "Travis Scott", "Kendrick Lamar", "Playboi Carti"],
  "릴러말즈": ["식케이", "창모", "기리보이", "박재범", "비오"],
  "머쉬베놈": ["염따", "지코", "창모", "기리보이", "박재범"],
  "염따": ["창모", "기리보이", "박재범", "지코"],
  "XXXTENTACION": ["Juice WRLD", "Lil Uzi Vert", "Playboi Carti", "Ken Carson", "Yeat"],
  "식케이": ["박재범", "릴러말즈", "창모", "pH-1", "그루비룸"],
  "J. Cole": ["Kendrick Lamar", "Drake", "Nas", "Jay-Z"],
  // -- EDM --
  "Kanine": ["Hedex", "Bru-C", "Bou", "Chase & Status", "Dimension", "Sub Focus"],
  "Macky Gee": ["Andy C", "Roni Size", "Goldie", "Shy FX", "High Contrast", "Metrik"],
  "Nia Archives": ["Shy FX", "Roni Size", "Goldie", "Overmono", "Chase & Status", "Bicep"],
  "Scooter": ["The Prodigy", "The Chemical Brothers", "Daft Punk", "Fatboy Slim", "Justice"],
  "Roni Size": ["Goldie", "Shy FX", "Andy C", "Chase & Status", "Nia Archives"],
  "Grafix": ["Metrik", "Dimension", "Sub Focus", "Wilkinson", "Netsky", "High Contrast"],
  "Delta Heavy": ["Pendulum", "Dimension", "Sub Focus", "Chase & Status", "Metrik", "Culture Shock"],
  "Andy C": ["Macky Gee", "Roni Size", "Goldie", "Shy FX", "Chase & Status", "High Contrast"],
  "Bru-C": ["Bou", "Sammy Virji", "Hedex", "Chase & Status"],
  "Tantrum Desire": ["Dimension", "Sub Focus", "Metrik", "Wilkinson", "Hedex", "Chase & Status"],
  "Chase & Status": ["Hedex", "Bru-C", "Bou", "Andy C", "Sigma", "Nia Archives"],
  "K motionz": ["Hedex", "Bru-C", "Bou", "Chase & Status", "Sammy Virji"],
  "Hedex": ["Kanine", "Bru-C", "Bou", "Chase & Status", "Dimension", "Sub Focus"],
  "Alan Fitzpatrick": ["Adam Beyer", "Charlotte de Witte", "Amelie Lens", "Reinier Zonneveld", "John Summit", "Fisher"],
  "Amelie Lens": ["Charlotte de Witte", "Adam Beyer", "Reinier Zonneveld", "I Hate Models", "Alan Fitzpatrick"],
  // -- POP --
  "OneRepublic": ["Maroon 5", "DNCE", "Charlie Puth", "Ed Sheeran", "Jonas Brothers", "Shawn Mendes"],
  "5 Seconds of Summer": ["One Direction", "Jonas Brothers", "Harry Styles", "Justin Bieber"],
  "Walk the Moon": ["Foster the People", "Passion Pit", "The 1975"],
  "Pitbull": ["Flo Rida", "Black Eyed Peas", "Madonna", "Katy Perry", "Rihanna"],
  "Billy Joel": ["Elton John", "Michael Jackson", "Madonna"],
  "Gracie Abrams": ["Taylor Swift", "Olivia Rodrigo", "Billie Eilish", "Sabrina Carpenter", "Conan Gray"],
  "Ava Max": ["Dua Lipa", "Katy Perry", "Ariana Grande", "Lady Gaga", "Kim Petras"],
  "Foster the People": ["Passion Pit", "The 1975", "Walk the Moon", "Lorde"],
  "Tate McRae": ["Sabrina Carpenter", "Olivia Rodrigo", "Madison Beer", "Billie Eilish", "Dua Lipa"],
  "Sigrid": ["MØ", "Ellie Goulding", "Dua Lipa", "Lorde", "Carly Rae Jepsen"],
  "Jessie J": ["Christina Aguilera", "Ariana Grande", "Demi Lovato", "Beyoncé", "Rihanna"],
  "Shawn Mendes": ["Justin Bieber", "Ed Sheeran", "Charlie Puth", "Jonas Brothers", "Harry Styles"],
  "Ellie Goulding": ["Dua Lipa", "MØ", "Sigrid", "Carly Rae Jepsen", "Lady Gaga"],
  "Doja Cat": ["Ariana Grande", "Dua Lipa", "Billie Eilish", "Charli xcx", "Kim Petras"],
  "Flo Rida": ["Pitbull", "Black Eyed Peas", "Madonna", "Katy Perry"],
  // -- JPOP --
  "KEYTALK": ["UNISON SQUARE GARDEN", "KANA-BOON", "04 Limited Sazabys", "Polkadot Stingray", "Mrs. GREEN APPLE"],
  "ELLEGARDEN": ["ONE OK ROCK", "ASIAN KUNG-FU GENERATION", "BUMP OF CHICKEN", "RADWIMPS", "SPYAIR", "coldrain"],
  "Frederic": ["Mrs. GREEN APPLE", "Sakanaction", "sumika", "Vaundy", "Official HIGE DANdism"],
  "SHISHAMO": ["Aimyon", "back number", "Polkadot Stingray", "Stereopony", "tuki."],
  "coldrain": ["ONE OK ROCK", "SiM", "MY FIRST STORY", "Survive Said The Prophet", "SPYAIR"],
  "DECO*27": ["Ado", "ZUTOMAYO", "Eve", "YOASOBI", "Yorushika", "syudou"],
  "back number": ["Aimyon", "BUMP OF CHICKEN", "Mrs. GREEN APPLE", "Official HIGE DANdism", "Vaundy"],
  "Polkadot Stingray": ["SHISHAMO", "Tokyo Jihen", "Sheena Ringo", "KANA-BOON"],
  "BAND-MAID": ["coldrain", "SiM", "ONE OK ROCK", "SPYAIR", "L'Arc-en-Ciel"],
  "Kyary Pamyu Pamyu": ["Ado", "YOASOBI", "XG", "imase", "ATARASHII GAKKO!"],
  "MAN WITH A MISSION": ["ONE OK ROCK", "SPYAIR", "coldrain", "FLOW", "UVERworld"],
  "XG": ["Ado", "YOASOBI", "imase", "Creepy Nuts"],
  "L'Arc-en-Ciel": ["FLOW", "RADWIMPS", "ONE OK ROCK", "ASIAN KUNG-FU GENERATION", "BUMP OF CHICKEN"],
  "LiSA": ["Ado", "YOASOBI", "Eve", "ZUTOMAYO", "Aimer"],
  "syudou": ["DECO*27", "Ado", "Eve", "ZUTOMAYO", "Yorushika"],
};

/**
 * Featured seed artists shown initially before the user taps any bubble.
 */
export const INITIAL_SEED_ARTISTS: Record<GenreTag, string[]> = {
  band: ['DAY6', 'QWER', '루시', '실리카겔', '잔나비', '터치드', '유다빈밴드', '엔플라잉', '페퍼톤스', '한로로', '혁오', '새소년', '드래곤포니', '극동아시아타이거즈'],
  kpop: ['NewJeans', '아일릿', 'aespa', 'IVE', 'LE SSERAFIM', '리센느', '투어스', '보이넥스트도어', '세븐틴', '방탄소년단', 'Stray Kids', 'TWICE', 'BLACKPINK', '소녀시대', '카라', '빅뱅', '샤이니', '플레이브'],
  rock: ['국카스텐', '쏜애플', '크라잉넛', '노브레인', '자우림', '체리필터', '버즈', '서태지와 아이들', 'Green Day', 'Linkin Park', 'Blink-182', 'Muse', 'Oasis', 'Queen', 'My Chemical Romance'],
  hiphop: ['에픽하이', '다이나믹 듀오', '리쌍', '빈지노', '박재범', '창모', '지코', '이영지', '비와이', '기리보이', 'Eminem', 'Kendrick Lamar', 'Travis Scott', 'J. Cole'],
  edm: ['Calvin Harris', 'Avicii', 'Zedd', 'David Guetta', 'Martin Garrix', 'Peggy Gou', 'Fred again..', 'Daft Punk', 'Disclosure', 'Tiësto', 'Alan Walker', 'Pendulum', 'Sub Focus', 'Wilkinson', 'Chase & Status'],
  pop: ['The Weeknd', 'Dua Lipa', 'Bruno Mars', 'Sabrina Carpenter', 'Olivia Rodrigo', 'Taylor Swift', 'Charlie Puth', 'Lady Gaga', 'Ariana Grande', 'Maroon 5', 'Justin Bieber', 'Doja Cat', 'OneRepublic', 'Coldplay'],
  jpop: ['YOASOBI', 'Mrs. GREEN APPLE', 'Official HIGE DANdism', 'Vaundy', 'King Gnu', 'Kenshi Yonezu', 'Ado', 'ZUTOMAYO', 'Yorushika', 'ONE OK ROCK', 'RADWIMPS', 'BUMP OF CHICKEN', 'SPYAIR', 'ELLEGARDEN', 'imase', 'Aimyon', 'back number', 'Creepy Nuts'],
};

const ARTIST_ALIAS_TO_CANON: Record<string, string> = {
  '데이식스': 'DAY6',
  'day6': 'DAY6',
  '아이브': 'IVE',
  'ive': 'IVE',
  '(여자)아이들': '(여자)아이들',
  '(g)i-dle': '(여자)아이들',
  'i-dle': '(여자)아이들',
  '아이들': '(여자)아이들',
  '투어스': '투어스',
  'tws': '투어스',
  '보이넥스트도어': '보이넥스트도어',
  'boynextdoor': '보이넥스트도어',
  '제로베이스원': '제로베이스원',
  'zerobaseone': '제로베이스원',
  '라이즈': '라이즈',
  'riize': '라이즈',
  '더 로즈': '더 로즈',
  'the rose': '더 로즈',
  '설': 'SURL',
  'surl': 'SURL',
  '엘르가든': 'ELLEGARDEN',
  'ellegarden': 'ELLEGARDEN',
  '스파이웨어': 'SPYAIR',
  'spyair': 'SPYAIR',
  '비와이': '비와이',
  'bewhy': '비와이',
  '그루비룸': '그루비룸',
  'groovyroom': '그루비룸',
  '기리보이': '기리보이',
  'giriboy': '기리보이',
  '염따': '염따',
  'yumdda': '염따',
  '프라이머리': '프라이머리',
  'primary': '프라이머리',
  '어반자카파': '어반자카파',
  'urban zakapa': '어반자카파',
  'f(x)': 'f(x)',
  '에프엑스': 'f(x)',
  '러브홀릭': '러브홀릭스',
  '러브홀릭스': '러브홀릭스',
  'loveholics': '러브홀릭스',
  '뉴진스': 'NewJeans',
  'newjeans': 'NewJeans',
  '에스파': 'aespa',
  '르세라핌': 'LE SSERAFIM',
  'le sserafim': 'LE SSERAFIM',
  '스테이씨': 'STAYC',
  'stayc': 'STAYC',
  '있지': 'ITZY',
  'itzy': 'ITZY',
  '스트레이 키즈': 'Stray Kids',
  'stray kids': 'Stray Kids',
  '엔하이픈': 'ENHYPEN',
  'enhypen': 'ENHYPEN',
  '에이티즈': 'ATEEZ',
  'ateez': 'ATEEZ',
  '트레저': 'TREASURE',
  'treasure': 'TREASURE',
  '블랙핑크': 'BLACKPINK',
  'blackpink': 'BLACKPINK',
  '트와이스': 'TWICE',
  'twice': 'TWICE',
  '엑소': 'EXO',
  'exo': 'EXO',
  '갓세븐': 'GOT7',
  'got7': 'GOT7',
  '악뮤': 'AKMU',
  'akmu': 'AKMU',
  '십센치': '10CM',
  '10cm': '10CM',
  '웨이브투어스': 'wave to earth',
  'wave to earth': 'wave to earth',
  '래드윔프스': 'RADWIMPS',
  'radwimps': 'RADWIMPS',
  '미세스 그린 애플': 'Mrs. GREEN APPLE',
  'mrs. green apple': 'Mrs. GREEN APPLE',
  '오피셜히게단디즘': 'Official HIGE DANdism',
  'official hige dandism': 'Official HIGE DANdism',
  '범프 오브 치킨': 'BUMP OF CHICKEN',
  'bump of chicken': 'BUMP OF CHICKEN',
  '요아소비': 'YOASOBI',
  'yoasobi': 'YOASOBI',
  '바운디': 'Vaundy',
  'vaundy': 'Vaundy',
  '킹누': 'King Gnu',
  'king gnu': 'King Gnu',
  '원 오크 록': 'ONE OK ROCK',
  'one ok rock': 'ONE OK ROCK',
  '아시안 쿵푸 제너레이션': 'ASIAN KUNG-FU GENERATION',
  'asian kung-fu generation': 'ASIAN KUNG-FU GENERATION',
  '우버월드': 'UVERworld',
  'uverworld': 'UVERworld',
  '카나분': 'KANA-BOON',
  'kana-boon': 'KANA-BOON',
  '요네즈 켄시': 'Kenshi Yonezu',
  'kenshi yonezu': 'Kenshi Yonezu',
  '아도': 'Ado',
  'ado': 'Ado',
  '계속 한밤중이면 좋을 텐데': 'ZUTOMAYO',
  'zutomayo': 'ZUTOMAYO',
  '요루시카': 'Yorushika',
  'yorushika': 'Yorushika',
  '아이묭': 'Aimyon',
  'aimyon': 'Aimyon',
  '후지이 카제': 'Fujii Kaze',
  'fujii kaze': 'Fujii Kaze',
  '백 넘버': 'back number',
  '백넘버': 'back number',
  'back number': 'back number',
  '세카이노 오와리': 'SEKAI NO OWARI',
  'sekai no owari': 'SEKAI NO OWARI',
  '유우리': 'Yuuri',
  'yuuri': 'Yuuri',
  '이마세': 'imase',
  'imase': 'imase',
  '츠키': 'tuki.',
  'tuki.': 'tuki.',
  '크리피 넛츠': 'Creepy Nuts',
  'creepy nuts': 'Creepy Nuts',
  '녹황색사회': 'Ryokuoushoku Shakai',
  'ryokuoushoku shakai': 'Ryokuoushoku Shakai',
  '마카로니 연필': 'Macaroni Empitsu',
  'macaroni empitsu': 'Macaroni Empitsu',
  '노벨브라이트': 'Novelbright',
  'novelbright': 'Novelbright',
  '스미카': 'sumika',
  'sumika': 'sumika',
  '히츠지분가쿠': 'Hitsuji Bungaku',
  'hitsuji bungaku': 'Hitsuji Bungaku',
  '결속밴드': 'Kessoku Band',
  'kessoku band': 'Kessoku Band',
  '퍼퓸': 'Perfume',
  'perfume': 'Perfume',
  '사카낙션': 'Sakanaction',
  'sakanaction': 'Sakanaction',
  '호시노 겐': 'Gen Hoshino',
  'gen hoshino': 'Gen Hoshino',
  '우타다 히카루': 'Hikaru Utada',
  'hikaru utada': 'Hikaru Utada',
  '스피츠': 'Spitz',
  'spitz': 'Spitz',
  '페기 구': 'Peggy Gou',
  'peggy gou': 'Peggy Gou',
  '이오공': '250',
  '캘빈 해리스': 'Calvin Harris',
  '아비치': 'Avicii',
  '제드': 'Zedd',
  '데이비드 게타': 'David Guetta',
  '마틴 개릭스': 'Martin Garrix',
  '다프트 펑크': 'Daft Punk',
  '위켄드': 'The Weeknd',
  '두아 리파': 'Dua Lipa',
  '브루노 마스': 'Bruno Mars',
  '찰리 푸스': 'Charlie Puth',
  '사브리나 카펜터': 'Sabrina Carpenter',
  '올리비아 로드리고': 'Olivia Rodrigo',
  '테일러 스위프트': 'Taylor Swift',
  '아리아나 그란데': 'Ariana Grande',
  '레이디 가가': 'Lady Gaga',
  '저스틴 비버': 'Justin Bieber',
  '마룬 5': 'Maroon 5',
  // -- Expanded aliases --
  "gogo star": "고고스타",
  "onewe": "원위",
  "ftisland": "FT아일랜드",
  "say sue me": "세이수미",
  "band nah": "나상현씨밴드",
  "sanullim": "산울림",
  "busker busker": "버스커 버스커",
  "j rabbit": "제이레빗",
  "red velvet": "레드벨벳",
  "koyote": "코요태",
  "yena": "최예나",
  "비원에이포": "B1A4",
  "4minute": "포미닛",
  "secret": "시크릿",
  "teen top": "틴탑",
  "triples": "트리플에스",
  "dalshabet": "달샤벳",
  "turbo": "터보",
  "galaxy express": "갤럭시 익스프레스",
  "the koxx": "칵스",
  "uneducated kid": "언에듀케이티드 키드",
  "bloo": "블루",
  "haon": "하온",
  "leellamarz": "릴러말즈",
  "mushvenom": "머쉬베놈",
  "sik-k": "식케이",
  "스쿠터": "Scooter",
  "delta heavy & hayley may": "Delta Heavy",
  "bru-c & bou": "Bru-C",
  "tantrum desire & sophie-grace": "Tantrum Desire",
  "hedex & eksman": "Hedex",
  "alan fitzpatrick & rebūke": "Alan Fitzpatrick",
  "아멜리 렌즈": "Amelie Lens",
  "charlotte de witte & amelie lens": "Amelie Lens",
  "원리퍼블릭": "OneRepublic",
  "도자 캣": "Doja Cat",
  "데코니나": "DECO*27",
  "밴드메이드": "BAND-MAID",
  "캬리 파뮤파뮤": "Kyary Pamyu Pamyu",
  "엑스지": "XG",
  "리사": "LiSA",
  "슈도": "syudou",
};

export function normalizeArtistKey(raw: string): string {
  const s = (raw || '').replace(/\u00a0/g, ' ').trim();
  if (!s) return '';
  const lower = s.toLowerCase();
  if (ARTIST_ALIAS_TO_CANON[lower]) return ARTIST_ALIAS_TO_CANON[lower];
  if (ARTIST_ALIAS_TO_CANON[s]) return ARTIST_ALIAS_TO_CANON[s];
  if (s.startsWith('(여자)아이들') || lower.startsWith('(g)i-dle')) return '(여자)아이들';
  if (lower.startsWith('f(x)')) return 'f(x)';
  const stripped = s.replace(/\s*\(.*?\)\s*/g, '').trim();
  const strippedLower = stripped.toLowerCase();
  return ARTIST_ALIAS_TO_CANON[strippedLower] || ARTIST_ALIAS_TO_CANON[stripped] || stripped;
}

function cleanDisplayArtistName(raw: string): string {
  const s = (raw || '').replace(/\u00a0/g, ' ').trim();
  if (!s) return '';
  if (s.startsWith('(여자)아이들')) return '(여자)아이들';
  if (s.toLowerCase().startsWith('(g)i-dle')) return '(G)I-DLE';
  if (s.toLowerCase().startsWith('f(x)')) return 'f(x)';
  return s.replace(/\s*\(.*?\)\s*/g, '').trim();
}

// Precompute bidirectional similarity links once at module load
const BIDIRECTIONAL_CLUSTERS: Map<string, string[]> = (() => {
  const map = new Map<string, Set<string>>();
  for (const [seed, relList] of Object.entries(ARTIST_SIMILARITY_CLUSTERS)) {
    if (!map.has(seed)) map.set(seed, new Set());
    for (const rel of relList) {
      map.get(seed)!.add(rel);
      if (!map.has(rel)) map.set(rel, new Set());
      map.get(rel)!.add(seed);
    }
  }
  const result = new Map<string, string[]>();
  for (const [k, set] of map.entries()) {
    result.set(k, Array.from(set));
  }
  return result;
})();

/**
 * Builds rich ArtistNode metadata from the loaded `allSongs` dataset.
 * Also builds bidirectional similarity links so any artist in the DB can expand related artists.
 */
export function buildArtistCatalog(allSongs: Song[], targetBpm?: number): Map<string, ArtistNode> {
  const map = new Map<string, ArtistNode>();

  // Pre-seed catalog from static metadata so ArtistSelectScreen renders instantaneously on Vercel
  // even before the full 22,019-song Firestore dataset finishes streaming.
  const hasLiveSongs = allSongs.length > 0;
  for (const [artistKey, seedMeta] of Object.entries(SEED_ARTIST_METADATA)) {
    map.set(artistKey, {
      name: seedMeta.name,
      nameKo: seedMeta.nameKo,
      nameEn: seedMeta.nameEn,
      genre: seedMeta.genre,
      coverUrl: seedMeta.coverUrl || '/logos/logo-green.png',
      trackCount: hasLiveSongs ? 0 : seedMeta.trackCount,
      bpm130_180Count: hasLiveSongs ? 0 : seedMeta.bpm130_180Count,
      related: [...(BIDIRECTIONAL_CLUSTERS.get(artistKey) || [])],
    });
  }

  for (const s of allSongs) {
    const rawArtist = normalizeArtistKey(s.artist);
    if (!rawArtist) continue;

    let node = map.get(rawArtist);
    if (!node) {
      node = {
        name: rawArtist,
        nameKo: cleanDisplayArtistName(s.artist_ko || rawArtist),
        nameEn: cleanDisplayArtistName(s.artist_en || rawArtist),
        genre: s.genre_tag,
        coverUrl: s.cover_url || '/logos/logo-green.png',
        trackCount: 0,
        bpm130_180Count: 0,
        related: [...(BIDIRECTIONAL_CLUSTERS.get(rawArtist) || [])],
      };
      map.set(rawArtist, node);
    }

    node.trackCount += 1;
    const bpm = s.raw_bpm || s.running_bpm || 0;
    if (targetBpm) {
      if (Math.abs(bpm - targetBpm) <= 2) {
        node.bpm130_180Count += 1;
      }
    } else if (bpm >= 130 && bpm <= 180) {
      node.bpm130_180Count += 1;
    }
    if (node.coverUrl === '/logos/logo-green.png' && s.cover_url) {
      node.coverUrl = s.cover_url;
    }
  }

  // Fallback related artists by genre for artists not in the curated graph
  for (const node of map.values()) {
    if (node.related.length < 4) {
      const genreSeeds = INITIAL_SEED_ARTISTS[node.genre] || [];
      for (const gs of genreSeeds) {
        if (gs !== node.name && !node.related.includes(gs) && map.has(gs)) {
          node.related.push(gs);
          if (node.related.length >= 6) break;
        }
      }
    }
  }

  return map;
}

export interface ExpandedArtistSets {
  selectedSet: Set<string>;
  relatedSet: Set<string>;
}

/**
 * Given a user's selected artists, returns `{ selectedSet, relatedSet }` (normalized artist names).
 */
export function getExpandedArtistSets(preferredArtists: string[]): ExpandedArtistSets {
  const selectedSet = new Set<string>(preferredArtists.map(normalizeArtistKey).filter(Boolean));
  const relatedSet = new Set<string>();

  for (const artist of selectedSet) {
    const connected = BIDIRECTIONAL_CLUSTERS.get(artist);
    if (!connected) continue;
    for (const rel of connected) {
      const normRel = normalizeArtistKey(rel);
      if (normRel && !selectedSet.has(normRel)) {
        relatedSet.add(normRel);
      }
    }
  }

  return { selectedSet, relatedSet };
}

/**
 * Checks if a song belongs to one of the user's selected artists ('selected')
 * or a related artist in the similarity cluster ('related').
 * Accepts either raw preferredArtists[] or precomputed ExpandedArtistSets for O(1) matching in loops.
 */
export function getSongArtistMatchTier(
  song: Song,
  preferredArtistsOrSets: string[] | ExpandedArtistSets | null
): 'selected' | 'related' | null {
  if (!preferredArtistsOrSets) return null;
  let selectedSet: Set<string>;
  let relatedSet: Set<string>;

  if (Array.isArray(preferredArtistsOrSets)) {
    if (preferredArtistsOrSets.length === 0) return null;
    ({ selectedSet, relatedSet } = getExpandedArtistSets(preferredArtistsOrSets));
  } else {
    if (preferredArtistsOrSets.selectedSet.size === 0) return null;
    ({ selectedSet, relatedSet } = preferredArtistsOrSets);
  }

  const candidates = [
    normalizeArtistKey(song.artist),
    normalizeArtistKey(song.artist_ko || ''),
    normalizeArtistKey(song.artist_en || ''),
  ].filter(Boolean);

  for (const c of candidates) {
    if (selectedSet.has(c)) return 'selected';
  }
  for (const c of candidates) {
    if (relatedSet.has(c)) return 'related';
  }
  return null;
}
