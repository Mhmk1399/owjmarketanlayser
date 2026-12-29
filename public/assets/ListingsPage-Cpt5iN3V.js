import{i as e,n as t,o as n,r}from"./index-BAVdekOh.js";import{a as i,i as a,n as o,o as s,r as c,t as l}from"./listingLabels-CkJKsrfI.js";import{a as u,l as d,m as f,n as p,p as m,s as h,t as g,u as _}from"./shared-o7dq5O_-.js";import{t as v}from"./DynamicSelect-B6euFdVr.js";import{n as y,t as b}from"./ListingAssignment-4ZN9oy9-.js";import{n as ee,r as x,t as S}from"./scoreExplanation-DU294_Na.js";var C=n(),w=e(),T={"scoring-ready":`آماده امتیازدهی`,"history-only":`فقط سابقه`},E={personal:`فایل شخصی`,"real-estate-business":`مشاور املاک`},te=new Map([[`divar`,`دیوار`],[`kashano`,`کاشانو`]]);function ne({listing:e,href:t,title:n}){let r=e.images?.[0],[a,o]=(0,C.useState)([]),s=[r?.thumbnailUrl,r?.url].find(e=>e&&!a.includes(e)),c=e.imageCount??e.images?.length??0;return(0,w.jsxs)(`div`,{className:`file-cover${s?` file-cover--photo`:``}`,children:[s&&(0,w.jsx)(`a`,{href:t,tabIndex:-1,"aria-label":`مشاهدهٔ ${n}`,children:(0,w.jsx)(`img`,{src:s,alt:i(r.alt),loading:`lazy`,decoding:`async`,referrerPolicy:`no-referrer`,onError:()=>o(e=>[...e,s])})}),(0,w.jsxs)(`span`,{className:`file-photos`,children:[(0,w.jsx)(u,{name:`photo`,size:15}),c>0?`${_(c)} تصویر`:`بدون تصویر`]})]})}function D({listing:e}){return(0,w.jsx)(`dl`,{className:`file-prices`,children:a(e).map(([e,t])=>(0,w.jsxs)(`div`,{children:[(0,w.jsx)(`dt`,{children:e}),(0,w.jsx)(`dd`,{children:Number.isFinite(t)?d(t):`اعلام نشده`})]},e))})}function re({listing:e,assignments:n}){let{isSuperadmin:r}=t(),a=r&&te.get(e.source?.provider),o=`/listing/${encodeURIComponent(e.token)}`,c=s(e.title),d=i(e.description),f=e.property||{},p=[...new Set([e.neighborhood,e.district].filter(Boolean))].join(`، `),h=e.listingEvidence,g=e.scenarioScore||h?.score,v=e.scenarioScore?e.scenarioEvidence:h?.score,y=[`available`,`stale`].includes(v?.status)&&Number.isFinite(g?.recommendation),C=Object.entries(e.amenities||{}).filter(([,e])=>e===!0),re=[[`متراژ`,Number.isFinite(f.area)?`${_(f.area)} متر`:`—`],[`اتاق`,_(f.rooms)],[`طبقه`,_(f.floor)],[`ساخت`,m(f.constructionYear)]],O=x(h),k=e.scenarioScore?.scenarioName||`امتیاز بازار`;return(0,w.jsxs)(`article`,{className:`catalog-card market-file`,children:[(0,w.jsxs)(`div`,{className:`file-content`,children:[(0,w.jsxs)(`div`,{className:`file-heading`,children:[(0,w.jsx)(ne,{listing:e,href:o,title:c}),(0,w.jsxs)(`div`,{className:`file-heading__text`,children:[(0,w.jsx)(`h2`,{children:(0,w.jsx)(`a`,{className:`file-title`,href:o,title:c,children:c})}),(0,w.jsxs)(`p`,{className:`file-location`,children:[(0,w.jsx)(u,{name:`location`,size:14}),(0,w.jsx)(`span`,{children:p||`مکان نامشخص`})]}),(0,w.jsxs)(`div`,{className:`file-badges`,children:[(0,w.jsx)(`span`,{className:`file-status`,"data-status":h?.availability,title:O,children:O}),a&&(0,w.jsxs)(`span`,{className:`file-source`,children:[`منبع: `,a]})]})]})]}),(0,w.jsx)(D,{listing:e}),(0,w.jsx)(`dl`,{className:`file-specs`,children:re.map(([e,t])=>(0,w.jsxs)(`div`,{children:[(0,w.jsx)(`dt`,{children:e}),(0,w.jsx)(`dd`,{children:t})]},e))}),(0,w.jsxs)(`details`,{className:`file-more`,children:[(0,w.jsxs)(`summary`,{children:[y?(0,w.jsxs)(`span`,{className:`file-score`,title:k,children:[(0,w.jsx)(`span`,{children:k}),` `,(0,w.jsx)(`strong`,{children:_(g.recommendation)}),v.status===`stale`&&(0,w.jsx)(`small`,{children:`تحلیل قدیمی`})]}):(0,w.jsx)(`span`,{children:`مشخصات و آخرین بررسی`}),(0,w.jsxs)(`span`,{className:`file-more__label`,children:[(0,w.jsx)(`span`,{children:`بیشتر`}),(0,w.jsx)(`span`,{children:`بستن`})]})]}),(0,w.jsxs)(`div`,{className:`file-extra`,children:[y&&(0,w.jsxs)(`p`,{className:`file-description`,children:[k,` · اطمینان مدل `,_(v.confidence),`٪`,Number.isFinite(g.rank)&&(0,w.jsxs)(w.Fragment,{children:[` · رتبهٔ `,_(g.rank)]})]}),(0,w.jsx)(`p`,{className:`file-description`,children:y?S(h?.score?.explanations?.[0])||`دلیل امتیاز و اطلاعات مقایسه در جزئیات فایل قابل مشاهده است.`:v?.status===`insufficient-data`?`داده کافی برای امتیاز وجود ندارد`:v?.status===`not-scored`?`هنوز برای این فایل امتیازی تولید نشده`:`اطلاعات امتیاز در دسترس نیست`}),(0,w.jsx)(ee,{evidence:h,compact:!0}),d&&(0,w.jsx)(`p`,{className:`file-description`,children:d}),(0,w.jsxs)(`div`,{className:`file-tags`,"aria-label":`نوع و ویژگی‌های آگهی`,children:[e.propertyDetails?.propertyType&&(0,w.jsx)(`span`,{children:e.propertyDetails.propertyType}),(0,w.jsx)(`span`,{children:E[e.advertiserType]||`آگهی‌دهنده نامشخص`}),(0,w.jsx)(`span`,{children:T[e.quality?.outcome]||`طبقه‌بندی‌نشده`}),C.slice(0,4).map(([e])=>(0,w.jsx)(`span`,{children:l[e]||e},e))]})]})]})]}),(0,w.jsxs)(`div`,{className:`file-actions`,children:[(0,w.jsx)(b,{token:e.token,assignments:n,removed:e.lifecycle?.status===`removed`}),(0,w.jsxs)(`a`,{className:`file-detail`,href:o,children:[`مشاهده جزئیات `,(0,w.jsx)(u,{name:`back`,size:17})]})]})]})}var O={source:`https://github.com/Hoseinnematolahi/Iran-district-municipality-Geo-Json/blob/main/Iran-district-municipality_V01.geojson`,timestamp:`2025-12-25T06:56:43Z`,copyright:`© OpenStreetMap contributors, ODbL 1.0, https://www.openstreetmap.org/copyright`,projection:`Tehran admin_level 9. Equirectangular at the midpoint latitude. Shared boundaries simplified at 1.3 SVG units. Labels at interior poles of inaccessibility.`,viewBox:`0 0 1232 776`,regions:[{region:1,osm:`relation/6728830`,center:[818,91],path:`M960,48 953,41 953,38 950,37 950,32 948,32 943,39 943,40 943,39 941,39 941,43 933,44 925,38 920,38 918,36 908,38 897,30 895,19 886,19 885,16 882,17 883,20 881,22 886,23 884,31 875,32 876,32 875,32 872,33 869,40 856,45 857,45 856,45 855,48 850,48 850,45 847,46 844,42 825,40 820,36 822,29 820,27 814,32 813,31 812,34 802,26 802,25 802,26 802,25 800,19 798,19 794,26 794,25 794,26 792,26 793,29 791,32 793,38 791,37 789,39 789,37 787,37 786,37 787,37 786,37 779,50 775,51 772,47 769,49 768,47 767,50 760,53 749,54 749,49 746,49 743,59 720,60 720,62 710,66 709,73 706,74 702,74 699,67 700,65 696,61 696,67 682,78 680,77 680,80 691,85 697,93 704,96 705,101 708,107 703,118 714,119 717,121 719,127 725,122 743,115 754,121 762,120 775,123 784,129 789,140 802,159 811,155 821,143 852,133 875,117 883,117 908,125 915,125 924,125 952,139 970,137 1001,148 1014,159 1033,162 1035,134 1039,121 1058,119 1058,115 1051,115 1052,110 1052,111 1052,110 1058,111 1060,109 1060,107 1057,106 1058,101 1054,99 1054,83 1056,82 1057,82 1056,82 1057,79 1055,78 1055,74 1059,70 1048,72 1044,69 1043,61 1046,63 1047,59 1045,58 1048,56 1049,52 1043,54 1040,53 1025,72 1021,67 1017,67 1018,61 1007,63 1007,64 1007,63 1005,62 1004,57 1000,56 997,58 996,55 992,53 990,44 984,49 987,53 982,56 981,53 975,51 971,51 969,54 965,55 965,52 963,52 964,48 960,48 960,49Z`},{region:2,osm:`relation/6728896`,center:[643,238],path:`M619,116 619,115 619,116 609,117 613,111 608,112 608,108 604,108 604,109 604,108 605,101 602,101 600,107 602,109 599,114 599,131 602,136 602,145 599,153 588,159 592,195 579,236 588,324 588,345 593,377 598,379 602,384 633,383 686,381 687,327 698,304 699,265 704,251 705,239 705,228 711,211 708,181 721,154 719,127 717,121 714,119 703,118 708,107 705,101 702,110 700,110 701,114 700,114 701,114 694,118 692,116 690,118 688,114 686,116 687,116 686,116 681,118 673,110 671,113 665,110 660,103 657,103 656,100 652,98 648,87 643,88 643,98 638,107 632,112 622,112Z`},{region:3,osm:`relation/6728897`,center:[761,186],path:`M915,125 908,125 883,117 875,117 852,133 821,143 811,155 802,159 789,140 784,129 775,123 762,120 754,121 743,115 723,123 719,127 721,154 708,181 711,211 705,228 705,239 775,234 787,241 790,268 810,267 822,261 838,261 846,263 852,249 851,235 859,229 862,210 867,195 892,160 900,138 907,135Z`},{region:4,osm:`relation/6728863`,center:[962,210],path:`M915,125 907,135 900,138 892,160 867,195 862,210 859,229 851,235 852,249 846,263 869,266 878,265 892,268 949,280 1052,296 1058,302 1059,312 1107,308 1118,309 1134,314 1169,314 1174,316 1174,308 1205,281 1213,267 1216,257 1203,253 1188,245 1171,244 1154,234 1143,217 1126,200 1106,185 1063,166 1033,162 1014,159 1001,148 970,137 952,139 924,125Z`},{region:5,osm:`relation/6729507`,center:[505,236],path:`M602,101 601,102 602,89 600,86 600,78 593,69 591,74 593,76 593,83 591,86 594,91 588,103 587,103 588,103 591,103 588,116 585,116 581,121 572,114 571,116 568,114 568,118 567,116 566,118 562,118 562,123 559,123 556,128 557,128 556,128 558,129 557,131 550,132 547,129 545,133 538,131 538,134 536,135 526,132 524,134 526,139 521,137 519,139 512,131 511,125 510,133 512,133 513,136 514,148 511,149 509,152 510,154 503,158 493,158 495,151 490,150 490,144 488,145 482,141 481,145 486,152 484,154 481,150 480,154 477,153 476,156 472,154 472,149 471,151 462,153 459,149 460,145 457,146 455,141 454,144 454,143 454,144 451,153 444,156 442,156 445,152 442,150 442,147 433,147 431,143 426,147 417,148 422,164 418,181 420,190 428,202 428,210 432,219 432,229 424,260 427,261 431,271 433,270 448,287 460,295 485,336 485,361 483,362 482,380 506,386 533,386 533,389 532,393 533,389 533,386 585,384 587,379 593,377 588,345 588,324 579,236 592,195 588,159 599,153 602,145 602,136 599,131 599,114 602,109 600,107Z`},{region:6,osm:`relation/6729037`,center:[744,327],path:`M705,239 704,251 699,265 698,304 687,327 686,381 767,379 798,378 796,351 801,329 796,319 794,309 784,293 790,268 787,241 775,234Z`},{region:7,osm:`relation/6729036`,center:[842,335],path:`M849,377 905,357 886,331 874,305 875,295 892,268 878,265 869,266 846,263 838,261 822,261 810,267 790,268 784,293 794,309 796,319 801,329 796,351 798,378Z`},{region:8,osm:`relation/6729035`,center:[918,312],path:`M905,357 1012,316 1059,312 1058,302 1052,296 949,280 892,268 875,295 874,305 886,331Z`},{region:9,osm:`relation/6729508`,center:[586,429],path:`M609,477 627,467 626,465 633,451 631,427 636,402 633,394 633,383 602,384 598,379 593,377 587,379 585,384 533,386 533,389 532,393 533,389 533,386 506,386 482,380 481,400 476,414 477,416 467,427 468,429 463,437 459,439 456,450 527,453 526,462 534,465 601,479Z`},{region:10,osm:`relation/6729501`,center:[662,446],path:`M633,383 633,394 636,402 631,427 633,451 626,465 627,467 642,473 667,477 682,473 694,466 686,381Z`},{region:11,osm:`relation/6729111`,center:[726,416],path:`M686,381 694,466 696,499 721,502 723,499 749,502 767,388 767,379Z`},{region:12,osm:`relation/6729112`,center:[801,455],path:`M843,482 847,413 849,377 798,378 767,379 767,388 749,502 759,503 809,499 842,495Z`},{region:13,osm:`relation/6729034`,center:[941,375],path:`M905,357 849,377 847,413 958,403 964,397 968,387 975,377 983,376 986,372 999,365 995,345 997,336 1002,330 1011,330 1016,333 1028,334 1031,341 1053,341 1061,344 1065,343 1070,337 1075,339 1075,333 1083,334 1083,331 1086,331 1097,335 1106,341 1116,342 1127,351 1131,351 1132,349 1130,345 1118,340 1127,337 1128,339 1138,339 1138,334 1143,336 1143,334 1145,334 1147,336 1148,334 1151,336 1151,334 1153,334 1158,338 1162,334 1172,335 1185,329 1199,327 1198,315 1174,316 1169,314 1134,314 1118,309 1107,308 1059,312 1012,316Z`},{region:14,osm:`relation/6729033`,center:[915,455],path:`M847,413 843,482 855,484 863,492 880,501 891,498 939,508 942,508 948,489 974,497 963,533 963,536 966,539 973,542 987,543 993,534 1001,529 1007,514 1011,489 1016,480 1022,475 1023,471 1002,460 1002,458 1014,449 983,409 958,403Z`},{region:15,osm:`relation/6729032`,center:[913,558],path:`M809,499 815,523 822,590 840,585 859,585 877,597 903,619 906,617 918,633 923,629 953,646 955,644 966,652 971,651 976,644 966,633 968,632 966,629 972,624 978,631 980,625 977,613 988,583 988,572 998,571 995,563 988,561 974,563 972,552 973,542 966,539 963,536 963,533 974,497 948,489 942,508 939,508 891,498 880,501 863,492 855,484 843,482 842,495Z`},{region:16,osm:`relation/6729110`,center:[770,550],path:`M809,499 759,503 749,502 723,499 721,502 696,499 696,511 697,516 709,524 722,540 716,556 719,560 722,560 721,562 748,612 745,628 756,628 776,624 785,618 802,601 822,590 815,523Z`},{region:17,osm:`relation/6729502`,center:[646,506],path:`M696,511 696,499 694,466 682,473 667,477 642,473 627,467 609,477 607,487 610,497 630,557 636,564 656,552 667,540 673,523 680,516Z`},{region:18,osm:`relation/6729503`,center:[560,529],path:`M563,611 591,587 626,566 636,564 630,557 610,497 607,487 609,477 601,479 534,465 526,462 527,453 456,450 438,449 404,443 369,436 350,430 345,442 344,456 349,473 358,485 377,497 464,537 508,563 543,586Z`},{region:19,osm:`relation/6729109`,center:[684,585],path:`M563,611 585,639 599,646 616,648 636,644 675,630 688,628 715,630 738,629 745,628 748,612 721,562 722,560 719,560 716,556 722,540 709,524 697,516 696,511 680,516 673,523 667,540 656,552 636,564 626,566 591,587Z`},{region:20,osm:`relation/6729031`,center:[815,659],path:`M903,619 877,597 859,585 840,585 822,590 802,601 785,618 776,624 756,628 745,628 738,629 748,638 754,638 751,654 756,657 755,660 761,661 773,691 776,691 778,717 775,718 779,731 778,739 783,744 784,751 799,747 797,731 796,730 797,731 800,725 803,725 800,722 801,719 809,719 821,725 829,725 834,723 847,723 855,719 855,731 851,728 850,733 857,734 868,729 874,739 877,739 879,744 887,748 892,760 904,757 905,756 901,752 901,753 901,752 891,735 883,712 865,678 865,670 868,649 867,642 872,637 897,627Z`},{region:21,osm:`relation/6729505`,center:[426,393],path:`M350,430 369,436 404,443 438,449 456,450 459,439 463,437 468,429 467,427 477,416 476,414 481,400 482,380 483,362 485,361 485,336 391,342 351,333 316,330 281,320 163,262 146,256 121,255 92,263 74,263 18,253 16,260 73,276 96,289 107,307 134,335 185,359 235,374 335,423 338,427Z`},{region:22,osm:`relation/6729506`,center:[359,268],path:`M485,336 460,295 448,287 433,270 431,271 427,261 424,260 432,229 432,219 428,210 428,202 420,190 418,181 394,183 390,182 390,179 374,197 365,194 362,198 347,204 306,202 307,200 283,196 274,200 248,201 236,191 229,188 216,189 193,197 187,203 185,208 169,209 109,229 96,230 87,226 76,232 64,234 66,237 62,238 63,236 56,236 57,232 53,234 52,228 53,228 52,228 49,227 49,230 49,229 49,230 50,232 47,233 46,236 44,235 44,231 44,230 44,231 42,232 40,229 37,229 39,226 35,228 35,223 35,222 35,223 33,220 33,223 33,224 33,223 31,223 32,220 30,220 30,219 30,220 28,219 28,218 28,219 26,222 23,244 18,253 74,263 92,263 121,255 146,256 163,262 281,320 316,330 351,333 391,342Z`}]},k=new Intl.NumberFormat(`fa-IR`,{notation:`compact`,maximumFractionDigits:0}),A=e=>`منطقه ${_(e)}`;function j(e,t){return e?Math.ceil(Math.sqrt(e/t)*4):0}function M(){let e=document.getElementById(`catalog-results`);e?.focus({preventScroll:!0}),e?.scrollIntoView({block:`start`})}function ie({distribution:e,region:t,onChange:n,onRetry:r}){let[i,a]=(0,C.useState)(null),[o,s]=(0,C.useState)(t||1),c=new Map(e?.regions?.map(e=>[Number(e.region),e.count])),l=Array.isArray(e?.regions),d=Math.max(0,...c.values()),f=e=>l?c.get(e)??0:null,p=t?f(t):e?.total,m=e=>{s(e||1),n(e)},h=e=>l?`${A(e)}، ${_(f(e))} آگهی`:A(e);function g(e,t){if(e.key===`Enter`||e.key===` `){e.preventDefault(),m(t);return}let n={ArrowLeft:1,ArrowDown:1,ArrowRight:-1,ArrowUp:-1}[e.key];if(!n)return;e.preventDefault();let r=O.regions.length,i=1+(t-1+n+r)%r;e.currentTarget.ownerSVGElement.querySelector(`[data-region="${i}"]`)?.focus()}return(0,w.jsxs)(`section`,{className:`district-map`,"aria-labelledby":`district-map-title`,children:[(0,w.jsxs)(`div`,{className:`district-map__heading`,children:[(0,w.jsxs)(`div`,{children:[(0,w.jsx)(`h2`,{id:`district-map-title`,children:`مناطق ۲۲گانهٔ تهران`}),(0,w.jsx)(`p`,{children:`برای فیلتر آگهی‌ها، یک منطقه را روی نقشه یا از فهرست انتخاب کنید.`})]}),(0,w.jsx)(`button`,{type:`button`,className:`district-map__reset`,onClick:()=>m(null),disabled:!t,children:`همهٔ مناطق`})]}),(0,w.jsxs)(`div`,{className:`district-map__body`,children:[(0,w.jsxs)(`div`,{className:`district-map__plot`,children:[(0,w.jsx)(`svg`,{viewBox:O.viewBox,className:`district-map__svg`,role:`group`,"aria-label":`نقشهٔ تهران، انتخاب منطقه با کلیدهای جهت و ورود`,children:O.regions.map(({region:e,center:[n,r],path:c})=>{let u=f(e);return(0,w.jsxs)(`g`,{"data-region":e,"data-level":j(u,d),"data-highlight":i===e,role:`button`,"aria-pressed":t===e,"aria-label":h(e),tabIndex:o===e?0:-1,onMouseEnter:()=>a(e),onMouseLeave:()=>a(null),onFocus:()=>{s(e),a(e)},onBlur:()=>a(null),onClick:()=>m(e),onKeyDown:t=>g(t,e),children:[(0,w.jsx)(`title`,{children:h(e)}),(0,w.jsx)(`path`,{d:c}),(0,w.jsx)(`text`,{className:`district-map__number`,x:n,y:r,children:_(e)}),l&&(0,w.jsx)(`text`,{className:`district-map__count`,x:n,y:r+22,children:u>=1e4?k.format(u):_(u)})]},e)})}),(0,w.jsxs)(`div`,{className:`district-map__legend`,children:[l&&(0,w.jsx)(`span`,{className:`district-map__scale`,children:d?(0,w.jsxs)(w.Fragment,{children:[`کمترین`,(0,w.jsx)(`span`,{"aria-hidden":`true`,children:[0,1,2,3,4].map(e=>(0,w.jsx)(`i`,{"data-level":e},e))}),`بیشترین (`,_(d),` آگهی)`]}):`هیچ آگهی منطبقی در این مناطق نیست`}),(0,w.jsx)(`a`,{dir:`ltr`,href:`https://www.openstreetmap.org/copyright`,target:`_blank`,rel:`noopener noreferrer`,children:`© OpenStreetMap`})]})]}),(0,w.jsx)(`div`,{className:`district-map__list`,role:`group`,"aria-label":`تعداد آگهی‌ها به تفکیک منطقه`,children:O.regions.map(({region:e})=>(0,w.jsxs)(`button`,{type:`button`,"aria-pressed":t===e,"aria-label":h(e),"data-highlight":i===e,onClick:()=>m(e),onMouseEnter:()=>a(e),onMouseLeave:()=>a(null),onFocus:()=>a(e),onBlur:()=>a(null),children:[(0,w.jsx)(`span`,{children:A(e)}),(0,w.jsx)(`strong`,{children:_(f(e))})]},e))})]}),(0,w.jsxs)(`div`,{className:`district-map__summary`,children:[(0,w.jsx)(`div`,{role:`status`,"aria-live":`polite`,children:e?e.failed?(0,w.jsxs)(w.Fragment,{children:[`آمار مناطق در دسترس نیست. `,(0,w.jsx)(`button`,{type:`button`,onClick:r,children:`تلاش دوباره`})]}):(0,w.jsxs)(w.Fragment,{children:[(0,w.jsx)(`strong`,{children:t?A(t):`همهٔ مناطق`}),` · `,_(p),` آگهی منطبق`]}):`در حال دریافت آمار مناطق…`}),(0,w.jsxs)(`button`,{type:`button`,className:`district-map__results`,onClick:M,children:[`مشاهدهٔ نتایج `,(0,w.jsx)(u,{name:`back`,size:17})]})]})]})}var N=40;function P(e,t,n=0){let r=new AbortController,i,a=!1,o=Date.now()+n;function s(){clearTimeout(i),!(document.hidden||a||r.signal.aborted)&&(i=setTimeout(async()=>{a=!0;try{await e(r.signal)}finally{a=!1,o=Date.now()+t,s()}},Math.max(0,o-Date.now())))}return document.addEventListener(`visibilitychange`,s),s(),()=>{document.removeEventListener(`visibilitychange`,s),clearTimeout(i),r.abort()}}var ae=[{value:`all`,label:`همه`},...Object.entries(c).map(([e,t])=>({value:e,label:t}))],oe=[{value:`all`,label:`همه وضعیت‌ها`},{value:`scoring-ready`,label:`آماده امتیازدهی`},{value:`history-only`,label:`فقط سابقه`}],se=[{value:`all`,label:`همه آگهی‌دهندگان`},{value:`personal`,label:`فایل شخصی`},{value:`real-estate-business`,label:`مشاور املاک`},{value:`unknown`,label:`نامشخص`}],ce=[{value:`all`,label:`همه رده‌ها`},{value:`strong-value`,label:`ارزش قوی`},{value:`promising`,label:`امیدبخش`},{value:`fair`,label:`منصفانه`},{value:`weak-value`,label:`ضعیف`}],le=`
  .listings-page {
    --catalog-bg: ${h.bg};
    --catalog-surface: ${h.surface};
    --catalog-ink: ${h.text};
    --catalog-muted: ${h.textMuted};
    --catalog-border: ${h.borderMed};
    --catalog-primary: ${h.primary};
    --catalog-accent: ${h.secondary};
    min-width: 0;
    min-height: 100svh;
    background: ${h.bg};
    color: ${h.text};
    font-family: var(--font-family);
    direction: rtl;
    overflow-x: clip;
    text-align: right;
  }
  .listings-page *, .listings-page *::before, .listings-page *::after {
    box-sizing: border-box;
  }
  .listings-page :where(a, button, input, summary):focus-visible {
    outline: 3px solid rgba(102, 48, 141, .26);
    outline-offset: 3px;
  }
  .listings-page :where(button, input) {
    font: inherit;
  }
  .listings-page a { color: inherit; }
  .listings-page .listings-main {
    width: min(100%, 1360px);
    margin-inline: auto;
    padding: clamp(18px, 3.2vw, 42px) clamp(16px, 3vw, 34px) 72px;
  }
  .listings-page .listings-hero {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 22px;
    align-items: center;
    padding: clamp(23px, 3vw, 39px);
    margin: 0 0 22px;
    background: ${h.surface};
    border: 1px solid ${h.border};
    border-radius: 23px;
    box-shadow: ${h.shadow};
    position: relative;
    overflow: hidden;
  }
  .listings-page .listings-hero::before {
    content: '';
    position: absolute;
    inset-block: 18px;
    right: 0;
    width: 3px;
    border-radius: 0 3px 3px 0;
    background: ${h.primary};
  }
  .listings-page .listings-hero > div { min-width: 0; }
  .listings-page .location-kicker {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 7px 12px;
    border-radius: 999px;
    background: ${h.primaryBg};
    color: ${h.primary};
    font-size: 12px;
    font-weight: 700;
    line-height: 1.5;
  }
  .listings-page .listings-hero h1 {
    margin: 14px 0 9px;
    font-size: clamp(25px, 3.1vw, 36px);
    line-height: 1.5;
    font-weight: 900;
    letter-spacing: -.55px;
    color: ${h.text};
  }
  .listings-page .listings-hero p {
    max-width: 650px;
    margin: 0;
    color: ${h.textSec};
    font-size: 13px;
    line-height: 2;
  }
  .listings-page .listing-total {
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    gap: 3px;
    min-width: 142px;
    min-height: 116px;
    padding: 14px 22px;
    background: ${h.raised};
    border: 1px solid ${h.border};
    border-radius: 18px;
    text-align: center;
  }
  .listings-page .listing-total strong {
    color: ${h.primary};
    font-size: clamp(29px, 3vw, 38px);
    line-height: 1.3;
    font-weight: 900;
    font-variant-numeric: tabular-nums;
  }
  .listings-page .listing-total span {
    color: ${h.textSec};
    font-size: 12px;
    font-weight: 650;
  }
  .listings-page .listing-filters {
    display: grid;
    grid-template-columns: minmax(0, 1.7fr) repeat(3, minmax(0, 1fr));
    gap: 14px;
    padding: clamp(17px, 2.6vw, 28px);
    margin-bottom: 23px;
    border: 1px solid ${h.border};
    border-radius: 22px;
    background: ${h.surface};
    box-shadow: ${h.shadow};
  }
  .listings-page .listing-filters__toolbar {
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px;
    padding-bottom: 4px;
  }
  .listings-page .listing-filters__toolbar h2 {
    margin: 0;
    font-size: 17px;
    line-height: 1.6;
    font-weight: 850;
    color: ${h.text};
  }
  .listings-page .listing-filters__toggle, .listings-page .listing-filters__show-results { display: none; }
  .listings-page .listing-filters__options { display: contents; }
  @media (min-width: 768px) {
    .listings-page .listing-filters__toolbar { grid-row: 1; }
    .listings-page .catalog-voice { grid-row: 2; }
  }
  .listings-page .listing-filters__toolbar .listing-reset {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    min-height: 42px;
    padding: 9px 15px;
    background: ${h.surface};
    border: 1px solid ${h.borderLight};
    border-radius: 11px;
    color: ${h.textSec};
    cursor: pointer;
    font-size: 12px;
    font-weight: 750;
    transition: background .18s ease, border-color .18s ease, color .18s ease;
  }
  .listings-page .listing-filters__toolbar .listing-reset:hover {
    background: ${h.primaryBg};
    border-color: ${h.primaryBg2};
    color: ${h.primary};
  }
  .listings-page :is(.listing-filter, .listing-choice) {
    display: flex;
    flex-direction: column;
    gap: 7px;
    min-width: 0;
    color: ${h.textSec};
    font-size: 12px;
    font-weight: 750;
  }
  .listings-page .listing-filter > span:first-child, .listings-page .listing-choice > label { line-height: 1.7; }
  .listings-page .listing-filter > input {
    display: block;
    width: 100%;
    min-width: 0;
    height: 49px;
    padding: 10px 13px;
    color: ${h.text};
    background: ${h.surface};
    border: 1px solid ${h.borderLight};
    border-radius: 12px;
    outline: none;
    font-size: 13px;
    font-weight: 600;
    direction: rtl;
    transition: border-color .18s ease, box-shadow .18s ease, background .18s ease;
  }
  .listings-page .listing-filter > input::placeholder {
    color: #91949c;
    font-weight: 450;
  }
  .listings-page .listing-filter > input:hover,
  .listings-page .listing-range-card input:hover {
    border-color: #b8bbc4;
  }
  .listings-page .listing-filter > input:focus,
  .listings-page .listing-range-card input:focus {
    outline: none;
    border-color: ${h.primary};
    box-shadow: 0 0 0 3px rgba(102,48,141,.095);
  }
  .listings-page .listing-filter--search { position: relative; }
  .listings-page .listing-filter--search input { padding-inline-start: 42px; }
  .listings-page .listing-search__icon {
    position: absolute;
    inset-inline-start: 14px;
    bottom: 15px;
    display: inline-flex;
    color: ${h.textMuted};
    pointer-events: none;
  }
  .listings-page .listing-filter-chips { grid-column:1/-1;display:flex;flex-wrap:wrap;gap:7px; }
  .listings-page .listing-filter-chips button { display:inline-flex;align-items:center;gap:7px;min-height:34px;padding:5px 10px;border:1px solid ${h.primaryBg2};border-radius:999px;background:${h.primaryBg};color:${h.primary};cursor:pointer;font:inherit;font-size:11px;font-weight:750; }
  .listings-page .scenario-filter-note { grid-column:1/-1;margin:-4px 0 0;color:${h.textMuted};font-size:11px;line-height:1.8; }
  .listings-page .catalog-voice { grid-column:1/-1;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:12px;padding:14px;border:1px solid ${h.primaryBg2};border-radius:14px;background:${h.primaryBg}; }
  .listings-page .catalog-voice__copy { min-width:0; }
  .listings-page .catalog-voice__copy strong { display:block;color:${h.text};font-size:13px; }
  .listings-page .catalog-voice__copy p { margin:4px 0 0;color:${h.textSec};font-size:11px;line-height:1.8;overflow-wrap:anywhere; }
  .listings-page .catalog-voice__actions { display:flex;align-items:center;gap:8px; }
  .listings-page .catalog-voice__button { display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:44px;padding:9px 13px;border:1px solid ${h.primaryBg2};border-radius:11px;background:${h.surface};color:${h.primary};cursor:pointer;font:inherit;font-size:12px;font-weight:800; }
  .listings-page .catalog-voice__button:disabled { cursor:not-allowed;opacity:.5; }
  .listings-page .catalog-voice__button.is-recording { border-color:${h.redBg2};background:${h.redBg};color:${h.red}; }
  .listings-page .catalog-voice__button svg { flex:none; }
  .listings-page .catalog-voice__status { grid-column:1/-1;margin:0;color:${h.textSec};font-size:11px;line-height:1.8; }
  .listings-page .catalog-voice__status[data-error="true"] { color:${h.red}; }
  .listings-page .listing-filters__advanced {
    grid-column: 1 / -1;
    min-width: 0;
    margin-top: 2px;
    border: 1px solid ${h.borderMed};
    background: ${h.surfaceLight};
    border-radius: 15px;
  }
  .listings-page .listing-filters__advanced > summary {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 53px;
    padding: 12px 17px;
    list-style: none;
    cursor: pointer;
    font-size: 13px;
    font-weight: 800;
    color: ${h.text};
    user-select: none;
  }
  .listings-page .listing-filters__advanced > summary::-webkit-details-marker { display: none; }
  .listings-page .listing-filters__advanced > summary .listing-filters__count {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 27px;
    height: 25px;
    padding: 2px 8px;
    border-radius: 8px;
    font-size: 11px;
    font-weight: 800;
    background: ${h.primaryBg};
    color: ${h.primary};
  }
  .listings-page .listing-filters__chevron {
    margin-inline-start: auto;
    display: inline-flex;
    align-items: center;
    transition: transform .18s ease;
    color: ${h.textMuted};
  }
  .listings-page .listing-filters__advanced[open] .listing-filters__chevron {
    transform: rotate(180deg);
  }
  .listings-page .listing-filters__advanced-body {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 17px;
    padding: 21px;
    border-top: 1px solid ${h.border};
  }
  .listings-page .listing-filters__advanced-body > :is(.listing-filter, .listing-choice) { grid-column: span 2; }
  .listings-page .listing-range-card {
    grid-column: span 2;
    display: grid;
    grid-template-columns: minmax(0,1fr) minmax(0,1fr);
    gap: 10px;
    min-width: 0;
    margin: 0;
    padding: 14px;
    background: ${h.surface};
    border: 1px solid ${h.border};
    border-radius: 14px;
  }
  .listings-page .listing-range-card > strong {
    grid-column: 1/-1;
    color: ${h.text};
    font-size: 13px;
    font-weight: 800;
  }
  .listings-page .listing-range-card > label {
    display: flex;
    flex-direction: column;
    min-width: 0;
    gap: 7px;
    color: ${h.textMuted};
    font-size: 11px;
    font-weight: 700;
  }
  .listings-page .listing-range-card input {
    display: block;
    width: 100%;
    min-width: 0;
    height: 45px;
    padding: 9px 10px;
    background: ${h.surface};
    border: 1px solid ${h.borderLight};
    border-radius: 10px;
    color: ${h.text};
    outline: 0;
    direction: rtl;
    font-size: 12px;
    font-weight: 600;
  }
  .listings-page .listing-range-card input::placeholder { color: #9296a1; font-weight: 450; }
  .listings-page .amenity-filter {
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
    padding: 15px 0 0;
    margin: 0;
    border: 0;
    border-top: 1px solid ${h.border};
    min-width: 0;
  }
  .listings-page .amenity-filter legend {
    padding: 0 0 11px;
    color: ${h.text};
    font-size: 13px;
    font-weight: 800;
  }
  .listings-page .amenity-filter button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 43px;
    padding: 9px 16px;
    background: ${h.surface};
    border: 1px solid ${h.borderLight};
    border-radius: 11px;
    color: ${h.textSec};
    cursor: pointer;
    font-size: 12px;
    font-weight: 750;
    transition: border-color .18s ease, background .18s ease, color .18s ease;
  }
  .listings-page .amenity-filter button:hover { border-color: ${h.primary}; color: ${h.primary}; }
  .listings-page .amenity-filter button.is-active {
    background: ${h.primaryBg};
    border-color: ${h.primaryBg2};
    color: ${h.primary};
  }
  .listings-page .amenity-filter button.is-active::before {
    content: '\\2713';
    display: inline-flex;
    align-items: center;
    margin-inline-end: 7px;
    font-size: 14px;
  }
  .listings-page .listing-results {
    display: flex;
    align-items: center;
    min-height: 47px;
    gap: 8px;
    margin: 0 1px 13px;
    color: ${h.textSec};
    font-size: 13px;
    line-height: 1.8;
    font-weight: 600;
  }
  .listings-page .catalog-pagination {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 12px;
    margin-top: 24px;
  }
  .listings-page .catalog-pagination button {
    min-height: 44px;
    padding: 0 16px;
    border: 1px solid ${h.borderMed};
    border-radius: 8px;
    background: ${h.surface};
    color: ${h.text};
    cursor: pointer;
  }
  .listings-page .catalog-pagination button:disabled {
    opacity: .45;
    cursor: not-allowed;
  }
  .listings-page .catalog-pagination span {
    color: ${h.textMuted};
    font-size: 13px;
    font-variant-numeric: tabular-nums;
  }
  .listings-page .listing-results::before {
    content: '';
    display: inline-block;
    height: 8px;
    width: 8px;
    border-radius: 50%;
    background: ${h.secondary};
    flex: none;
  }
  .listings-page .catalog-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 350px), 1fr));
    grid-auto-rows: 1fr;
    align-items: stretch;
    gap: 14px;
  }
  .listings-page .catalog-grid:has(.file-more[open]) {
    grid-auto-rows: auto;
    align-items: start;
  }
  .listings-page .location-state {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12px;
    width: 100%;
    min-height: 135px;
    padding: 28px 18px;
    border: 1px solid ${h.border};
    border-radius: 19px;
    background: ${h.surface};
    color: ${h.textSec};
    text-align: center;
    font-size: 14px;
    font-weight: 650;
  }
  .listings-page .location-state:not(.location-state--error)::before {
    content: '';
    width: 20px;
    height: 20px;
    border: 2px solid ${h.primaryBg2};
    border-top-color: ${h.primary};
    border-radius: 50%;
    animation: owjCatalogSpin 750ms linear infinite;
    flex: none;
  }
  .listings-page .location-state--error {
    min-height: 120px;
    border-color: ${h.redBg2};
    background: ${h.redBg};
    color: ${h.red};
    overflow-wrap: anywhere;
  }
  .listings-page .catalog-empty {
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-direction: column;
    gap: 12px;
    min-height: 300px;
    padding: 36px 18px;
    background: ${h.surface};
    border: 1px solid ${h.border};
    border-radius: 20px;
    color: ${h.textSec};
    text-align: center;
  }
  .listings-page .catalog-empty svg { color: ${h.textMuted}; }
  .listings-page .catalog-empty h2 {
    margin: 0;
    color: ${h.text};
    font-size: 18px;
    line-height: 1.6;
    font-weight: 850;
  }
  .listings-page .catalog-empty p { margin: 0; font-size: 13px; line-height: 1.8; }
  .listings-page .catalog-empty button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 46px;
    padding: 11px 20px;
    border: 0;
    border-radius: 11px;
    background: ${h.primary};
    color: white;
    cursor: pointer;
    font-size: 13px;
    font-weight: 800;
  }
  @keyframes owjCatalogSpin { to { transform: rotate(360deg); } }
  @media (max-width: 1180px) {
    .listings-page .listing-filters {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .listings-page .listing-filter--search { grid-column: span 3; }
    .listings-page .listing-filters__advanced-body > :is(.listing-filter, .listing-choice) { grid-column: span 3; }
    .listings-page .listing-range-card { grid-column: span 3; }
  }
  @media (max-width: 767px) {
    .listings-page .listings-main { padding: 16px 14px 54px; }
    .listings-page .listings-hero {
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 8px;
      padding: 4px 0 12px;
      border: 0;
      margin-bottom: 0;
      border-radius: 0;
      box-shadow: none;
      background: transparent;
    }
    .listings-page .listings-hero::before,
    .listings-page .listings-hero :is(.location-kicker, p) { display: none; }
    .listings-page .listings-hero h1 { margin: 0; font-size: clamp(1.1rem, 4.8vw, 1.45rem); }
    .listings-page .listing-total {
      flex-direction: row;
      gap: 4px;
      min-width: 0;
      min-height: 0;
      padding: 4px 8px;
      border-radius: 8px;
    }
    .listings-page .listing-total strong { font-size: 1rem; }
    .listings-page .listing-filters {
      grid-template-columns: repeat(2, minmax(0,1fr));
      gap: 12px;
      padding: 16px;
      border-radius: 18px;
      margin-bottom: 14px;
    }
    .listings-page .listing-filters__toolbar { gap: 8px; padding: 0; }
    .listings-page .listing-filters__toolbar h2 { display: none; }
    .listings-page .listing-filters__toggle, .listings-page .listing-filters__show-results {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
      padding: 6px 12px;
      border: 1px solid ${h.primaryBg2};
      border-radius: 10px;
      font: inherit;
      font-size: .875rem;
      font-weight: 700;
      color: ${h.primary};
      background: ${h.primaryBg};
      cursor: pointer;
    }
    .listings-page .listing-filters__show-results { grid-column: 1 / -1; }
    .listings-page .listing-filters__toggle-count { font-size: .75rem; }
    .listings-page .listing-filters__options[data-expanded="false"] > :not([role="alert"]) { display: none; }
    .listings-page .listing-filters__toolbar .listing-reset[data-idle="true"] { display: none; }
    .listings-page .listing-filters__toolbar .listing-reset { min-height: 41px; padding-inline: 10px; font-size: 11px; }
    .listings-page .listing-filter--search { grid-column: 1 / -1; }
    .listings-page .listing-filter--district { grid-column: 1 / -1; }
    .listings-page .listing-filter-chips button { min-height:40px; }
    .listings-page .catalog-voice { grid-template-columns:minmax(0,1fr); }
    .listings-page .catalog-voice__actions { width:100%; }
    .listings-page .catalog-voice__button { flex:1;min-height:48px; }
    .listings-page .listing-filter > input { height: 49px; }
    .listings-page .listing-filters__advanced-body { grid-template-columns: repeat(2,minmax(0,1fr)); padding: 15px; gap: 12px; }
    .listings-page .listing-filters__advanced-body > :is(.listing-filter, .listing-choice) { grid-column: 1 / -1; }
    .listings-page .listing-range-card { grid-column: 1 / -1; }
    .listings-page .listing-results { font-size: 12px; line-height: 1.9; }
  }
  @media (max-width: 360px) {
    .listings-page .listing-filters { padding: 13px; gap: 10px; }
    .listings-page .listing-filter:not(.listing-filter--search) > input { padding-inline: 9px; }
    .listings-page .listing-range-card { padding: 11px; }
    .listings-page .listing-range-card input { font-size: 11px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .listings-page *, .listings-page *::before, .listings-page *::after {
      animation: none !important;
      transition: none !important;
      scroll-behavior: auto !important;
    }
  }
`;function F({id:e,label:t,className:n=``,...r}){return(0,w.jsxs)(`div`,{className:`listing-choice ${n}`,children:[(0,w.jsx)(`label`,{htmlFor:e,children:t}),(0,w.jsx)(v,{id:e,label:t,...r})]})}function ue({onApply:e,resultCount:t}){let[n,r]=(0,C.useState)(null),[i,a]=(0,C.useState)(`idle`),[o,s]=(0,C.useState)(``),[c,l]=(0,C.useState)(!1),u=(0,C.useRef)(null),d=(0,C.useRef)(null),f=(0,C.useRef)([]),p=(0,C.useRef)(null);(0,C.useEffect)(()=>{let e=new AbortController;return fetch(`/ai/voice/status`,{signal:e.signal}).then(e=>e.ok?e.json():{enabled:!1}).then(e=>r(!!e.enabled)).catch(()=>r(!1)),()=>e.abort()},[]);let m=()=>{p.current&&window.clearTimeout(p.current),p.current=null,d.current?.getTracks().forEach(e=>e.stop()),d.current=null,u.current=null};(0,C.useEffect)(()=>()=>m(),[]);let h=async t=>{a(`processing`),l(!1),s(`در حال تبدیل صدا و ساخت فیلترها…`);try{let n=await fetch(`/ai/voice/catalog-filters`,{method:`POST`,headers:{"Content-Type":t.type.split(`;`)[0]||`audio/webm`},body:t}),r=await n.json();if(!n.ok)throw Error(r.message||`HTTP ${n.status}`);e(r.filters||{}),s(`درخواست «${r.transcript}» به فیلترهای کاتالوگ تبدیل شد.`)}catch(e){l(!0),s(e.message||`پردازش درخواست صوتی ناموفق بود.`)}finally{a(`idle`)}};return n===!1?(0,w.jsx)(`div`,{className:`catalog-voice`,children:(0,w.jsxs)(`div`,{className:`catalog-voice__copy`,children:[(0,w.jsx)(`strong`,{children:`جستجوی صوتی`}),(0,w.jsx)(`p`,{children:`برای فعال‌شدن ورودی و خروجی صوتی، کلید سرور OpenAI را تنظیم کنید.`})]})}):(0,w.jsxs)(`div`,{className:`catalog-voice`,children:[(0,w.jsxs)(`div`,{className:`catalog-voice__copy`,children:[(0,w.jsx)(`strong`,{children:`فیلتر با صدای شما`}),(0,w.jsx)(`p`,{children:`مثلاً بگویید: «آپارتمان‌های ونک و میرداماد، بالای ۷۰ امتیاز، شخصی و دارای پارکینگ».`})]}),(0,w.jsxs)(`div`,{className:`catalog-voice__actions`,children:[(0,w.jsxs)(`button`,{className:`catalog-voice__button${i===`recording`?` is-recording`:``}`,type:`button`,disabled:n!==!0||![`idle`,`recording`].includes(i),"aria-pressed":i===`recording`,onClick:i===`recording`?()=>{u.current?.state===`recording`&&u.current.stop()}:async()=>{if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder>`u`){l(!0),s(`مرورگر شما ضبط صدا را پشتیبانی نمی‌کند.`);return}try{let e=await navigator.mediaDevices.getUserMedia({audio:!0});d.current=e,f.current=[];let t=[`audio/webm;codecs=opus`,`audio/ogg;codecs=opus`,`audio/webm`].find(e=>MediaRecorder.isTypeSupported(e)),n=new MediaRecorder(e,t?{mimeType:t}:void 0);u.current=n,n.ondataavailable=e=>{e.data.size&&f.current.push(e.data)},n.onstop=()=>{let e=new Blob(f.current,{type:n.mimeType||`audio/webm`});m(),e.size&&h(e)},n.start(),a(`recording`),l(!1),s(`در حال ضبط؛ درخواست ملک را بگویید. ضبط حداکثر ۲۰ ثانیه است.`),p.current=window.setTimeout(()=>n.stop(),2e4)}catch(e){m(),l(!0),s(e.name===`NotAllowedError`?`برای استفاده از جستجوی صوتی، دسترسی میکروفن را فعال کنید.`:`شروع ضبط صدا ناموفق بود.`)}},children:[(0,w.jsxs)(`svg`,{"aria-hidden":`true`,width:`17`,height:`17`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`2`,strokeLinecap:`round`,children:[(0,w.jsx)(`rect`,{x:`9`,y:`2`,width:`6`,height:`12`,rx:`3`}),(0,w.jsx)(`path`,{d:`M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8`})]}),i===`recording`?`پایان ضبط`:i===`processing`?`در حال پردازش`:`گفتن فیلترها`]}),(0,w.jsxs)(`button`,{className:`catalog-voice__button`,type:`button`,disabled:n!==!0||i!==`idle`,onClick:async()=>{a(`speaking`),l(!1),s(`در حال ساخت صدای نتیجه با OpenAI…`);try{let e=await fetch(`/ai/voice/speech`,{method:`POST`,headers:{"Content-Type":`application/json`},body:JSON.stringify({text:`طبق فیلترهای فعلی، ${t} آگهی منطبق پیدا شده است.`})});if(!e.ok){let t=await e.json().catch(()=>({}));throw Error(t.message||`HTTP ${e.status}`)}let n=URL.createObjectURL(await e.blob()),r=new Audio(n);r.onended=()=>URL.revokeObjectURL(n),r.onerror=()=>URL.revokeObjectURL(n),await r.play(),s(`صدای پخش‌شده با هوش مصنوعی OpenAI تولید شده است.`)}catch(e){l(!0),s(e.message||`ساخت یا پخش صدا ناموفق بود.`)}finally{a(`idle`)}},children:[(0,w.jsxs)(`svg`,{"aria-hidden":`true`,width:`17`,height:`17`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`2`,strokeLinecap:`round`,children:[(0,w.jsx)(`path`,{d:`M11 5 6 9H2v6h4l5 4V5Z`}),(0,w.jsx)(`path`,{d:`M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12`})]}),`شنیدن نتیجه`]})]}),o&&(0,w.jsx)(`p`,{className:`catalog-voice__status`,role:c?`alert`:`status`,"data-error":c,children:o})]})}function I(){let{catalogOnly:e,push:n}=t();f();let i=new URLSearchParams(window.location.search),[a,s]=(0,C.useState)([]),[c,l]=(0,C.useState)(!0),[d,m]=(0,C.useState)(null),[h,v]=(0,C.useState)(i.get(`q`)||``),[b,ee]=(0,C.useState)(i.get(`map`)===`1`),[x,S]=(0,C.useState)(()=>{let e=Number(i.get(`region`));return Number.isInteger(e)&&e>=1&&e<=22?e:null}),[T,E]=(0,C.useState)(null),[te,ne]=(0,C.useState)(0),[D,O]=(0,C.useState)(!1),k=(0,C.useRef)(null),[A,j]=(0,C.useState)([...new Set(i.getAll(`district`).filter(e=>e&&e!==`all`))]),[M,I]=(0,C.useState)(i.get(`category`)||`all`),[L,R]=(0,C.useState)(i.get(`readiness`)||`all`),[z,de]=(0,C.useState)(i.get(`status`)||`active`),[B,V]=(0,C.useState)(i.get(`advertiserType`)||`all`),[H,U]=(0,C.useState)(e?`all`:i.get(`scenario`)||`all`),[fe,pe]=(0,C.useState)([]),[me,he]=(0,C.useState)(!1),[ge,_e]=(0,C.useState)(0),[W,ve]=(0,C.useState)({districts:[],categories:[],bounds:{}}),ye=(0,C.useMemo)(()=>[...new Set([...W.districts,...A])].map(e=>({value:e,label:e})),[W.districts,A]),be=(0,C.useMemo)(()=>{let e=new Set(W.categories);return M!==`all`&&e.add(M),[{value:`all`,label:`همه دسته‌ها`},...Array.from(e,e=>({value:e,label:o(e)}))]},[W.categories,M]),xe=(0,C.useMemo)(()=>{let e=fe.map(e=>({value:e.scenarioId,label:e.name}));return H!==`all`&&!e.some(e=>e.value===H)&&e.push({value:H,label:`سناریوی انتخاب‌شده`}),[{value:`all`,label:`امتیاز اصلی بازار`},...e]},[fe,H]),[G,Se]=(0,C.useState)(0),[Ce,we]=(0,C.useState)(i.get(`minPrice`)||``),[Te,Ee]=(0,C.useState)(i.get(`maxPrice`)||``),[De,Oe]=(0,C.useState)(i.get(`minPricePerMeter`)||``),[K,ke]=(0,C.useState)(i.get(`maxPricePerMeter`)||``),[Ae,je]=(0,C.useState)(i.get(`minArea`)||``),[Me,Ne]=(0,C.useState)(i.get(`maxArea`)||``),[Pe,Fe]=(0,C.useState)(i.get(`minRooms`)||``),[Ie,Le]=(0,C.useState)(i.get(`minYear`)||``),[Re,ze]=(0,C.useState)(i.get(`minScore`)||``),[Be,Ve]=(0,C.useState)(i.get(`maxScore`)||``),[He,Ue]=(0,C.useState)(i.get(`minConfidence`)||``),[We,Ge]=(0,C.useState)(i.get(`maxRisk`)||``),[Ke,qe]=(0,C.useState)(i.get(`scoreBand`)||`all`),[q,Je]=(0,C.useState)(i.getAll(`amenity`)),J=new URLSearchParams;for(let[e,t]of Object.entries({q:h.trim(),category:M,readiness:L,status:z,advertiserType:B,scenario:H,minPrice:Ce,maxPrice:Te,minPricePerMeter:De,maxPricePerMeter:K,minArea:Ae,maxArea:Me,minRooms:Pe,minYear:Ie,minScore:Re,maxScore:Be,minConfidence:He,maxRisk:We,scoreBand:Ke}))t&&t!==`all`&&J.set(e,t);A.forEach(e=>J.append(`district`,e)),q.forEach(e=>J.append(`amenity`,e));let Y=J.toString();x&&J.set(`region`,String(x));let X=J.toString(),[Ye,Xe]=(0,C.useState)({page:0,filterKey:X}),Z=Ye.filterKey===X?Ye.page:0;(0,C.useEffect)(()=>{l(!0),m(null);let e=!1;return P(async t=>{let n=new URLSearchParams(X);n.set(`limit`,String(N)),n.set(`offset`,String(Z*N));let r=`/api/catalog?${n}`;await fetch(r,{signal:t,cache:`no-store`,headers:{accept:`application/json`}}).then(async e=>{if(e.ok)return e.json();if(H!==`all`&&e.status<500){let t={"scenario-not-found":`این سناریو در دسترس نیست. سناریوی دیگری انتخاب کنید.`,"scores-not-generated":`هنوز امتیاز پایه‌ای برای رتبه‌بندی فایل‌ها ثبت نشده است.`}[(await e.json().catch(()=>({}))).error];if(t)throw Object.assign(Error(t),{status:e.status})}throw Object.assign(Error(`HTTP ${e.status}`),{status:e.status})}).then(n=>{if(t.aborted)return;m(null);let r=Math.max(0,Math.ceil((n.total||0)/N)-1);if(Z>r){Xe({page:r,filterKey:X});return}s(n.listings||[]),Se(n.total||0),e=!0}).catch(n=>{t.aborted||(n.status>=400&&n.status<500&&![408,429].includes(n.status)&&(e=!1),m({message:n.message,showPrevious:e}))}).finally(()=>{t.aborted||l(!1)})},6e4,250)},[Z,X,H]),(0,C.useEffect)(()=>{if(b)return E(null),P(async e=>{try{let t=await fetch(`/api/catalog/districts?${Y}`,{signal:e,cache:`no-store`,headers:{accept:`application/json`}});if(!t.ok)throw Error();let n=await t.json();if(!Array.isArray(n.regions))throw Error();e.aborted||E({key:Y,...n})}catch{e.aborted||E({key:Y,failed:!0})}},6e4,250)},[b,Y,te]),(0,C.useEffect)(()=>P(async e=>{try{let t=await fetch(`/api/catalog/facets`,{signal:e,cache:`no-store`});if(t.ok){let n=await t.json();e.aborted||ve(n)}}catch{}},3e5),[]),(0,C.useEffect)(()=>{if(e)return;let t=new AbortController;return fetch(`/scoring-scenarios`,{signal:t.signal,headers:{accept:`application/json`}}).then(async e=>{if(!e.ok)throw Error();let{scenarios:t}=await e.json();if(!Array.isArray(t))throw Error();pe(t)}).catch(()=>{t.signal.aborted||he(!0)}),()=>t.abort()},[e,ge]);let Q=a,Ze=y(Q.map(e=>e.token)),Qe=Math.ceil(G/N),$e=e=>{Xe({page:e,filterKey:X}),document.getElementById(`catalog-results`)?.scrollIntoView({block:`start`})};(0,C.useEffect)(()=>{let e=new URLSearchParams(X);z===`active`?e.delete(`status`):z===`all`&&e.set(`status`,`all`),b&&e.set(`map`,`1`),window.history.replaceState(null,``,`/catalog${e.size?`?${e}`:``}`)},[X,z,b]);let et=()=>{v(``),S(null),j([]),I(`all`),R(`all`),de(`active`),V(`all`),U(`all`),we(``),Ee(``),Oe(``),ke(``),je(``),Ne(``),Fe(``),Le(``),ze(``),Ve(``),Ue(``),Ge(``),qe(`all`),Je([])},tt=e=>Je(t=>t.includes(e)?t.filter(t=>t!==e):[...t,e]),nt=e=>{let t=e=>Number.isFinite(e)?String(e):``;v(e.query||``),S(null),j(Array.isArray(e.districts)?e.districts:[]),I(e.category||`all`),R(e.readiness||`all`),de(e.status||`active`),V(e.advertiserType||`all`),U(e.scenarioId||`all`),we(t(e.minPrice)),Ee(t(e.maxPrice)),Oe(t(e.minPricePerMeter)),ke(t(e.maxPricePerMeter)),je(t(e.minArea)),Ne(t(e.maxArea)),Fe(t(e.minRooms)),Le(t(e.minYear)),ze(t(e.minScore)),Ve(t(e.maxScore)),Ue(t(e.minConfidence)),Ge(t(e.maxRisk)),qe(e.scoreBand||`all`),Je(Array.isArray(e.amenities)?e.amenities:[])},$=[L!==`all`,B!==`all`,!!Ce,!!Te,!!De,!!K,!!Ae,!!Me,!!Pe,!!Ie,!!Re,!!Be,!!He,!!We,Ke!==`all`].filter(Boolean).length+q.length,rt=$+A.length+Number(!!x)+Number(M!==`all`)+Number(z!==`active`)+Number(H!==`all`);return(0,w.jsxs)(`div`,{className:`listings-page`,dir:`rtl`,children:[(0,w.jsx)(`style`,{children:le}),(0,w.jsx)(p,{active:`listings`}),(0,w.jsxs)(`main`,{className:`listings-main`,id:`main-content`,tabIndex:-1,children:[(0,w.jsxs)(`header`,{className:`listings-hero`,children:[(0,w.jsxs)(`div`,{children:[(0,w.jsxs)(`span`,{className:`location-kicker`,children:[(0,w.jsx)(u,{name:`database`,size:17}),` فهرست املاک`]}),(0,w.jsx)(`h1`,{children:`آگهی‌های تهران`})]}),(0,w.jsxs)(`div`,{className:`listing-total`,children:[(0,w.jsx)(`strong`,{children:c||d&&!d.showPrevious?`—`:_(G)}),(0,w.jsx)(`span`,{children:`آگهی منطبق`})]}),(0,w.jsxs)(`div`,{className:`catalog-map-controls`,children:[(0,w.jsxs)(`button`,{type:`button`,className:`catalog-map-toggle`,"aria-expanded":b,"aria-controls":`catalog-district-map`,onClick:()=>ee(e=>!e),children:[(0,w.jsx)(`svg`,{width:`20`,height:`20`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.8`,strokeLinejoin:`round`,strokeLinecap:`round`,"aria-hidden":`true`,children:(0,w.jsx)(`path`,{d:`M3 5.5 9 3l6 2.5L21 3v15.5L15 21l-6-2.5L3 21zM9 3v15.5M15 5.5V21`})}),b?`بستن نقشه`:`نمایش روی نقشه`]}),x&&(0,w.jsxs)(`button`,{className:`catalog-region-chip`,type:`button`,"aria-label":`حذف فیلتر منطقه ${_(x)}`,onClick:()=>S(null),children:[`منطقه `,_(x),` `,(0,w.jsx)(u,{name:`close`,size:16})]})]})]}),(0,w.jsx)(`div`,{id:`catalog-district-map`,hidden:!b,children:b&&(0,w.jsx)(ie,{distribution:T?.key===Y?T:null,region:x,onChange:S,onRetry:()=>ne(e=>e+1)})}),(0,w.jsx)(r,{push:n}),(0,w.jsxs)(`section`,{className:`listing-filters`,"aria-label":`فیلتر آگهی‌ها`,children:[(0,w.jsxs)(`div`,{className:`listing-filters__toolbar`,children:[(0,w.jsx)(`h2`,{children:`فیلتر آگهی‌ها`}),(0,w.jsxs)(`button`,{type:`button`,className:`listing-filters__toggle`,ref:k,"aria-expanded":D,"aria-controls":`catalog-filter-options`,onClick:()=>O(e=>!e),children:[(0,w.jsx)(u,{name:`sliders`,size:17}),D?`بستن فیلترها`:`فیلترها`,rt>0&&(0,w.jsxs)(`span`,{className:`listing-filters__toggle-count`,children:[`(`,_(rt),` فعال)`]})]}),(0,w.jsx)(`button`,{className:`listing-reset`,type:`button`,"data-idle":!rt&&!h,onClick:et,children:`پاک‌کردن فیلترها`})]}),(0,w.jsxs)(`label`,{className:`listing-filter listing-filter--search`,htmlFor:`listing-search`,children:[(0,w.jsx)(`span`,{children:`جستجو`}),(0,w.jsx)(`span`,{className:`listing-search__icon`,"aria-hidden":`true`,children:(0,w.jsxs)(`svg`,{width:`18`,height:`18`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.9`,strokeLinecap:`round`,strokeLinejoin:`round`,children:[(0,w.jsx)(`circle`,{cx:`10.8`,cy:`10.8`,r:`6.7`}),(0,w.jsx)(`path`,{d:`m16 16 4.2 4.2`})]})}),(0,w.jsx)(`input`,{id:`listing-search`,value:h,onChange:e=>v(e.target.value),placeholder:`عنوان، محله یا شناسه آگهی`})]}),(0,w.jsxs)(`div`,{id:`catalog-filter-options`,className:`listing-filters__options`,"data-expanded":D,children:[!e&&(0,w.jsx)(ue,{onApply:nt,resultCount:G}),(0,w.jsx)(F,{id:`district-filter`,label:`محله‌ها`,className:`listing-filter--district`,options:ye,value:A,onChange:j,multiple:!0,searchable:!0,placeholder:`همه محله‌ها`,searchPlaceholder:`جستجوی محله`}),(0,w.jsx)(F,{id:`category-filter`,label:`دسته`,value:M,onChange:I,options:be}),(0,w.jsx)(F,{id:`lifecycle-filter`,label:`وضعیت انتشار`,value:z,onChange:de,options:ae}),!e&&(0,w.jsxs)(w.Fragment,{children:[(0,w.jsx)(F,{id:`scenario-filter`,label:`سناریوی مرتب‌سازی`,value:H,onChange:U,options:xe,searchable:!0}),(0,w.jsx)(`p`,{className:`scenario-filter-note`,children:H===`all`?`فیلتر امتیاز بر اساس آخرین مدل فعال بازار اعمال می‌شود.`:`نتایج با امتیاز سناریوی انتخاب‌شده دوباره محاسبه و از بیشترین امتیاز مرتب می‌شوند.`}),me&&(0,w.jsxs)(`div`,{className:`scenario-filter-note`,role:`alert`,children:[`دریافت فهرست سناریوها ناموفق بود.`,` `,(0,w.jsx)(`button`,{type:`button`,onClick:()=>{he(!1),_e(e=>e+1)},children:`تلاش دوباره`})]})]}),A.length>0&&(0,w.jsx)(`div`,{className:`listing-filter-chips`,"aria-label":`محله‌های انتخاب‌شده`,children:A.map(e=>(0,w.jsxs)(`button`,{type:`button`,onClick:()=>j(t=>t.filter(t=>t!==e)),children:[e,(0,w.jsx)(`span`,{"aria-hidden":`true`,children:`×`})]},e))}),(0,w.jsxs)(`details`,{className:`listing-filters__advanced`,defaultOpen:$>0,children:[(0,w.jsxs)(`summary`,{children:[(0,w.jsx)(`span`,{children:`فیلترهای بیشتر`}),$>0&&(0,w.jsx)(`span`,{className:`listing-filters__count`,children:_($)}),(0,w.jsx)(`span`,{className:`listing-filters__chevron`,"aria-hidden":`true`,children:(0,w.jsx)(`svg`,{width:`18`,height:`18`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.9`,strokeLinecap:`round`,strokeLinejoin:`round`,children:(0,w.jsx)(`path`,{d:`m6 9 6 6 6-6`})})})]}),(0,w.jsxs)(`div`,{className:`listing-filters__advanced-body`,children:[(0,w.jsx)(F,{id:`readiness-filter`,label:`پوشش داده`,value:L,onChange:R,options:oe}),(0,w.jsx)(F,{id:`advertiser-filter`,label:`نوع آگهی‌دهنده`,value:B,onChange:V,options:se}),(0,w.jsxs)(`div`,{className:`listing-range-card`,children:[(0,w.jsx)(`strong`,{children:H===`all`?`امتیاز اصلی بازار`:`امتیاز سناریوی انتخاب‌شده`}),(0,w.jsxs)(`label`,{children:[`از`,(0,w.jsx)(`input`,{inputMode:`numeric`,min:`0`,max:`100`,value:Re,onChange:e=>ze(e.target.value),placeholder:`۰`})]}),(0,w.jsxs)(`label`,{children:[`تا`,(0,w.jsx)(`input`,{inputMode:`numeric`,min:`0`,max:`100`,value:Be,onChange:e=>Ve(e.target.value),placeholder:`۱۰۰`})]})]}),(0,w.jsx)(F,{id:`score-band-filter`,label:`رده امتیاز`,value:Ke,onChange:qe,options:ce}),(0,w.jsxs)(`label`,{className:`listing-filter`,children:[(0,w.jsx)(`span`,{children:`حداقل اطمینان`}),(0,w.jsx)(`input`,{inputMode:`numeric`,min:`0`,max:`100`,value:He,onChange:e=>Ue(e.target.value),placeholder:`مثلاً ۶۰`})]}),(0,w.jsxs)(`label`,{className:`listing-filter`,children:[(0,w.jsx)(`span`,{children:`حداکثر ریسک`}),(0,w.jsx)(`input`,{inputMode:`numeric`,min:`0`,max:`100`,value:We,onChange:e=>Ge(e.target.value),placeholder:`مثلاً ۳۰`})]}),(0,w.jsxs)(`div`,{className:`listing-range-card`,children:[(0,w.jsx)(`strong`,{children:`قیمت کل`}),(0,w.jsxs)(`label`,{children:[`از`,(0,w.jsx)(`input`,{inputMode:`numeric`,value:Ce,onChange:e=>we(e.target.value),placeholder:`حداقل تومان`})]}),(0,w.jsxs)(`label`,{children:[`تا`,(0,w.jsx)(`input`,{inputMode:`numeric`,value:Te,onChange:e=>Ee(e.target.value),placeholder:`حداکثر تومان`})]})]}),(0,w.jsxs)(`div`,{className:`listing-range-card`,children:[(0,w.jsx)(`strong`,{children:`قیمت هر متر`}),(0,w.jsxs)(`label`,{children:[`از`,(0,w.jsx)(`input`,{inputMode:`numeric`,value:De,onChange:e=>Oe(e.target.value),placeholder:`حداقل`})]}),(0,w.jsxs)(`label`,{children:[`تا`,(0,w.jsx)(`input`,{inputMode:`numeric`,value:K,onChange:e=>ke(e.target.value),placeholder:`حداکثر`})]})]}),(0,w.jsxs)(`div`,{className:`listing-range-card`,children:[(0,w.jsx)(`strong`,{children:`متراژ`}),(0,w.jsxs)(`label`,{children:[`از`,(0,w.jsx)(`input`,{inputMode:`numeric`,value:Ae,onChange:e=>je(e.target.value),placeholder:`حداقل متر`})]}),(0,w.jsxs)(`label`,{children:[`تا`,(0,w.jsx)(`input`,{inputMode:`numeric`,value:Me,onChange:e=>Ne(e.target.value),placeholder:`حداکثر متر`})]})]}),(0,w.jsxs)(`label`,{className:`listing-filter`,children:[(0,w.jsx)(`span`,{children:`حداقل اتاق`}),(0,w.jsx)(`input`,{inputMode:`numeric`,value:Pe,onChange:e=>Fe(e.target.value),placeholder:`مثلاً ۲`})]}),(0,w.jsxs)(`label`,{className:`listing-filter`,children:[(0,w.jsx)(`span`,{children:`حداقل سال ساخت`}),(0,w.jsx)(`input`,{inputMode:`numeric`,value:Ie,onChange:e=>Le(e.target.value),placeholder:`مثلاً ۱۳۹۵`})]}),(0,w.jsxs)(`fieldset`,{className:`amenity-filter`,children:[(0,w.jsx)(`legend`,{children:`امکانات الزامی`}),[[`elevator`,`آسانسور`],[`parking`,`پارکینگ`],[`storage`,`انباری`],[`balcony`,`بالکن`]].map(([e,t])=>(0,w.jsx)(`button`,{type:`button`,"aria-pressed":q.includes(e),className:q.includes(e)?`is-active`:``,onClick:()=>tt(e),children:t},e))]})]})]}),(0,w.jsx)(`button`,{type:`button`,className:`listing-filters__show-results`,onClick:()=>{O(!1),k.current?.focus()},children:`دیدن نتایج`})]})]}),(0,w.jsx)(`div`,{id:`catalog-results`,tabIndex:-1,className:`listing-results`,role:`status`,"aria-live":`polite`,children:c?`در حال دریافت نتایج`:d&&!d.showPrevious?`دریافت نتایج ناموفق بود`:G>0?`نمایش ${_(Z*N+1)} تا ${_(Z*N+Q.length)} از ${_(G)} آگهی منطبق`:`آگهی منطبقی پیدا نشد`}),c&&(0,w.jsx)(`div`,{className:`location-state`,children:`در حال بارگذاری آگهی‌ها…`}),d&&(0,w.jsx)(`div`,{className:`location-state location-state--error`,children:d.showPrevious?`به‌روزرسانی انجام نشد. آخرین نتیجه نمایش داده می‌شود و به‌روزرسانی دوباره انجام خواهد شد.`:`بارگذاری ناموفق بود: ${d.message}`}),!c&&(!d||d.showPrevious)&&(0,w.jsxs)(`section`,{className:`catalog-grid`,"aria-label":`نتایج آگهی‌ها`,children:[Q.map(e=>(0,w.jsx)(re,{listing:e,assignments:Ze},e.token)),!Q.length&&(0,w.jsxs)(`div`,{className:`catalog-empty`,children:[(0,w.jsx)(u,{name:`database`,size:32}),(0,w.jsx)(`h2`,{children:`آگهی منطبقی پیدا نشد`}),(0,w.jsx)(`p`,{children:`فیلترها را تغییر دهید یا پاک کنید.`}),(0,w.jsx)(`button`,{type:`button`,onClick:et,children:`نمایش آگهی‌های فعال`})]})]}),(!d||d.showPrevious)&&Qe>1&&(0,w.jsxs)(`nav`,{className:`catalog-pagination`,"aria-label":`صفحه‌بندی آگهی‌ها`,children:[(0,w.jsx)(`button`,{type:`button`,disabled:c||Z===0,onClick:()=>$e(Z-1),children:`صفحه قبل`}),(0,w.jsxs)(`span`,{children:[`صفحه `,_(Z+1),` از `,_(Qe)]}),(0,w.jsx)(`button`,{type:`button`,disabled:c||Z+1>=Qe,onClick:()=>$e(Z+1),children:`صفحه بعد`})]})]}),(0,w.jsx)(g,{})]})}export{I as default};