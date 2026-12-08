// Original Formulae and Tables catalogue and exact archive page numbers, extracted from index.html.
export const pages:readonly number[]=[9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74,76,77,78,79,80,81,82,84,85,86,87,88,89,90,91,92,93,94,95,96,97,98];
export const sections:readonly {id:string;name:string}[]=[
  {
    "id": "length-area",
    "name": "Length and Area"
  },
  {
    "id": "surface-volume",
    "name": "Surface Area and Volume"
  },
  {
    "id": "area-approx",
    "name": "Area Approximations"
  },
  {
    "id": "trigonometry",
    "name": "Trigonometry"
  },
  {
    "id": "geometry",
    "name": "Geometry"
  },
  {
    "id": "coord-geometry",
    "name": "Co-ordinate Geometry"
  },
  {
    "id": "algebra",
    "name": "Algebra"
  },
  {
    "id": "indices-logs",
    "name": "Indices and Logarithms"
  },
  {
    "id": "sequences-series",
    "name": "Sequences and Series"
  },
  {
    "id": "sets-logic",
    "name": "Sets and Logic"
  },
  {
    "id": "calculus",
    "name": "Calculus"
  },
  {
    "id": "economics",
    "name": "Economics"
  },
  {
    "id": "financial-maths",
    "name": "Financial Mathematics"
  },
  {
    "id": "statistics",
    "name": "Statistics and Probability"
  },
  {
    "id": "units-measurement",
    "name": "Units of Measurement"
  },
  {
    "id": "physical-constants",
    "name": "Fundamental Physical Constants"
  },
  {
    "id": "particle-physics",
    "name": "Particle Physics"
  },
  {
    "id": "mechanics",
    "name": "Mechanics"
  },
  {
    "id": "heat-temp",
    "name": "Heat and Temperature"
  },
  {
    "id": "light-sound",
    "name": "Light and Sound"
  },
  {
    "id": "geometric-optics",
    "name": "Geometric Optics"
  },
  {
    "id": "electricity",
    "name": "Electricity"
  },
  {
    "id": "radioactivity",
    "name": "Radioactivity"
  },
  {
    "id": "chemistry-constants",
    "name": "Chemistry"
  },
  {
    "id": "physical-quantities",
    "name": "Symbols & Units of Common Physical Quantities"
  },
  {
    "id": "circuit-symbols",
    "name": "Electrical Circuit Symbols"
  },
  {
    "id": "elements",
    "name": "The Elements"
  }
];
export type FormulaEntry={id:string;section:string;name:string;nameGa:string;page:number;aliases:readonly string[]};
export const entries:readonly FormulaEntry[]=[
  {
    "id": "parallelogram",
    "section": "length-area",
    "name": "Parallelogram",
    "nameGa": "Comhthreomharán",
    "page": 9,
    "aliases": [
      "area of a parallelogram"
    ]
  },
  {
    "id": "trapezium",
    "section": "length-area",
    "name": "Trapezium",
    "nameGa": "Traipéisiam",
    "page": 9,
    "aliases": [
      "area of a trapezium",
      "trapezoid area"
    ]
  },
  {
    "id": "circle-disc",
    "section": "length-area",
    "name": "Circle / Disc",
    "nameGa": "Ciorcal / Diosca",
    "page": 9,
    "aliases": [
      "area of a circle",
      "circle area",
      "circumference",
      "circumference of a circle",
      "circle formula",
      "pi r squared",
      "2 pi r"
    ]
  },
  {
    "id": "arc-sector",
    "section": "length-area",
    "name": "Arc / Sector",
    "nameGa": "Stua / Teascóg",
    "page": 10,
    "aliases": [
      "arc length",
      "sector area",
      "area of a sector",
      "radians arc"
    ]
  },
  {
    "id": "triangle-area",
    "section": "length-area",
    "name": "Triangle",
    "nameGa": "Triantán",
    "page": 10,
    "aliases": [
      "area of a triangle",
      "half ab sin c",
      "triangle area formula"
    ]
  },
  {
    "id": "cylinder",
    "section": "surface-volume",
    "name": "Cylinder",
    "nameGa": "Sorcóir",
    "page": 11,
    "aliases": [
      "volume of a cylinder",
      "surface area of a cylinder",
      "curved surface area cylinder"
    ]
  },
  {
    "id": "cone",
    "section": "surface-volume",
    "name": "Cone",
    "nameGa": "Cón",
    "page": 11,
    "aliases": [
      "volume of a cone",
      "surface area of a cone",
      "curved surface area cone"
    ]
  },
  {
    "id": "frustum-cone",
    "section": "surface-volume",
    "name": "Frustum of Cone",
    "nameGa": "Frustam cóin",
    "page": 12,
    "aliases": [
      "frustum volume",
      "frustum of a cone"
    ]
  },
  {
    "id": "prism",
    "section": "surface-volume",
    "name": "Solid of Uniform Cross-Section (Prism)",
    "nameGa": "Sólad de thrasghearradh aonfhoirmeach (priosma)",
    "page": 12,
    "aliases": [
      "prism volume",
      "volume of a prism"
    ]
  },
  {
    "id": "pyramid",
    "section": "surface-volume",
    "name": "Pyramid on any Base",
    "nameGa": "Pirimid ar bhonn ar bith",
    "page": 12,
    "aliases": [
      "volume of a pyramid",
      "pyramid volume"
    ]
  },
  {
    "id": "trapezoidal-rule",
    "section": "area-approx",
    "name": "Trapezoidal Rule",
    "nameGa": "Riail thraipéasoideach",
    "page": 13,
    "aliases": [
      "trapezoidal rule area approximation"
    ]
  },
  {
    "id": "simpsons-rule",
    "section": "area-approx",
    "name": "Simpson's Rule",
    "nameGa": "Riail Simpson",
    "page": 13,
    "aliases": [
      "simpsons rule",
      "area approximation simpson"
    ]
  },
  {
    "id": "trig-ratios",
    "section": "trigonometry",
    "name": "Trig Ratios & Standard Angles",
    "nameGa": "Triantánacht",
    "page": 14,
    "aliases": [
      "sin cos tan table",
      "unit circle",
      "standard angles table",
      "trig identities tan cot sec cosec",
      "trigonometric ratios"
    ]
  },
  {
    "id": "compound-angle",
    "section": "trigonometry",
    "name": "Compound Angle Formulae",
    "nameGa": "Foirmlí uillinneacha comhshuite",
    "page": 15,
    "aliases": [
      "sin(a+b)",
      "cos(a+b)",
      "tan(a+b)",
      "compound angle formulas",
      "addition formulae trig"
    ]
  },
  {
    "id": "double-angle",
    "section": "trigonometry",
    "name": "Double Angle Formulae",
    "nameGa": "Foirmlí uillinneacha dúbailte",
    "page": 15,
    "aliases": [
      "cos2a",
      "sin2a",
      "tan2a",
      "double angle formulas"
    ]
  },
  {
    "id": "prod-to-sum",
    "section": "trigonometry",
    "name": "Products to Sums and Differences",
    "nameGa": "Iolraigh a thiontú ina suimeanna agus ina ndifríochtaí",
    "page": 16,
    "aliases": [
      "product to sum formulae",
      "2cosAcosB"
    ]
  },
  {
    "id": "sum-to-prod",
    "section": "trigonometry",
    "name": "Sums and Differences to Products",
    "nameGa": "Suimeanna agus difríochtaí a thiontú ina n-iolraigh",
    "page": 16,
    "aliases": [
      "sum to product formulae",
      "cosA+cosB"
    ]
  },
  {
    "id": "triangle-trig",
    "section": "trigonometry",
    "name": "Trigonometry of the Triangle (Sine & Cosine Rule)",
    "nameGa": "Triantánacht an triantáin",
    "page": 17,
    "aliases": [
      "sine rule",
      "cosine rule",
      "law of sines",
      "law of cosines",
      "area of a triangle half ab sin c"
    ]
  },
  {
    "id": "right-angle-triangle",
    "section": "trigonometry",
    "name": "Right-Angled Triangle / Pythagoras",
    "nameGa": "Triantán dronuilleach",
    "page": 17,
    "aliases": [
      "pythagoras theorem",
      "pythagorean theorem",
      "soh cah toa"
    ]
  },
  {
    "id": "geometry-notation",
    "section": "geometry",
    "name": "Geometry Notation",
    "nameGa": "Nodaireacht",
    "page": 18,
    "aliases": [
      "line notation",
      "line segment notation",
      "vector notation geometry"
    ]
  },
  {
    "id": "vector-operations",
    "section": "geometry",
    "name": "Vector Operations",
    "nameGa": "Oibríochtaí le veicteoirí",
    "page": 18,
    "aliases": [
      "vector norm",
      "scalar product",
      "dot product",
      "magnitude of a vector"
    ]
  },
  {
    "id": "coord-line",
    "section": "coord-geometry",
    "name": "Line (slope, length, midpoint, equation)",
    "nameGa": "Líne",
    "page": 19,
    "aliases": [
      "slope of a line",
      "midpoint formula",
      "length of a line segment",
      "equation of a line",
      "point dividing a line segment",
      "area of a triangle coordinates"
    ]
  },
  {
    "id": "coord-distance-angle",
    "section": "coord-geometry",
    "name": "Distance from a Point to a Line / Angle Between Lines",
    "nameGa": "Fad ó phointe go líne",
    "page": 20,
    "aliases": [
      "distance from point to line",
      "angle between two lines",
      "perpendicular distance formula"
    ]
  },
  {
    "id": "coord-circle",
    "section": "coord-geometry",
    "name": "Circle (coordinate geometry)",
    "nameGa": "Ciorcal",
    "page": 20,
    "aliases": [
      "equation of a circle",
      "tangent to a circle",
      "centre and radius of a circle",
      "general equation of a circle"
    ]
  },
  {
    "id": "quadratic-formula",
    "section": "algebra",
    "name": "Roots of the Quadratic Equation",
    "nameGa": "Fréamhacha na cothromóide cearnaí",
    "page": 21,
    "aliases": [
      "quadratic formula",
      "quadratic equation roots",
      "-b plus or minus sqrt"
    ]
  },
  {
    "id": "matrix-inverse",
    "section": "algebra",
    "name": "Inverse of a Matrix",
    "nameGa": "Inbhéartach na maitríse",
    "page": 21,
    "aliases": [
      "matrix inverse",
      "determinant of a matrix",
      "2x2 matrix inverse"
    ]
  },
  {
    "id": "de-moivre",
    "section": "algebra",
    "name": "De Moivre's Theorem",
    "nameGa": "Teoirim de Moivre",
    "page": 21,
    "aliases": [
      "de moivres theorem",
      "complex numbers theorem"
    ]
  },
  {
    "id": "binomial-theorem",
    "section": "algebra",
    "name": "Binomial Theorem",
    "nameGa": "An Teoirim dhéthéarmach",
    "page": 21,
    "aliases": [
      "binomial theorem",
      "binomial expansion",
      "binomial coefficients",
      "ncr formula"
    ]
  },
  {
    "id": "indices-laws",
    "section": "indices-logs",
    "name": "Laws of Indices",
    "nameGa": "Séasla",
    "page": 22,
    "aliases": [
      "laws of indices",
      "index rules",
      "exponent rules"
    ]
  },
  {
    "id": "logs-laws",
    "section": "indices-logs",
    "name": "Laws of Logarithms",
    "nameGa": "Logartaim",
    "page": 22,
    "aliases": [
      "laws of logarithms",
      "log rules",
      "log laws"
    ]
  },
  {
    "id": "arithmetic-sequence",
    "section": "sequences-series",
    "name": "Arithmetic Sequence or Series",
    "nameGa": "Seichimh uimhríochta nó sraith comhchéimseach",
    "page": 23,
    "aliases": [
      "arithmetic sequence formula",
      "arithmetic series formula",
      "nth term arithmetic"
    ]
  },
  {
    "id": "geometric-sequence",
    "section": "sequences-series",
    "name": "Geometric Sequence or Series",
    "nameGa": "Seichimh iolraíocha nó sraith iolraíoch",
    "page": 23,
    "aliases": [
      "geometric sequence formula",
      "geometric series formula",
      "sum to infinity"
    ]
  },
  {
    "id": "set-symbols",
    "section": "sets-logic",
    "name": "Set Symbols",
    "nameGa": "Siombailí na dtacar",
    "page": 24,
    "aliases": [
      "set notation",
      "union symbol",
      "intersection symbol",
      "subset symbol",
      "null set"
    ]
  },
  {
    "id": "number-sets",
    "section": "sets-logic",
    "name": "Number Sets (N, Z, Q, R, C)",
    "nameGa": "Tacair uimhreacha",
    "page": 24,
    "aliases": [
      "natural numbers",
      "integers",
      "rational numbers",
      "real numbers",
      "complex numbers set"
    ]
  },
  {
    "id": "logic-symbols",
    "section": "sets-logic",
    "name": "Logic Symbols",
    "nameGa": "Siombailí loighce",
    "page": 25,
    "aliases": [
      "and or not nand nor",
      "implies symbol",
      "logic notation"
    ]
  },
  {
    "id": "de-morgans-laws",
    "section": "sets-logic",
    "name": "De Morgan's Laws",
    "nameGa": "Dlíthe de Morgan",
    "page": 25,
    "aliases": [
      "de morgans law",
      "negation of and or"
    ]
  },
  {
    "id": "negation-quantifiers",
    "section": "sets-logic",
    "name": "Negation and Quantifiers",
    "nameGa": "Séanadh agus cainníochtóirí",
    "page": 25,
    "aliases": [
      "for all",
      "there exists",
      "quantifiers logic"
    ]
  },
  {
    "id": "derivatives-table",
    "section": "calculus",
    "name": "Derivatives",
    "nameGa": "Díorthaigh",
    "page": 26,
    "aliases": [
      "derivative table",
      "differentiation table",
      "derivative of sin cos tan ln"
    ]
  },
  {
    "id": "product-rule",
    "section": "calculus",
    "name": "Product Rule",
    "nameGa": "Riail an toraidh",
    "page": 26,
    "aliases": [
      "product rule differentiation"
    ]
  },
  {
    "id": "quotient-rule",
    "section": "calculus",
    "name": "Quotient Rule",
    "nameGa": "Riail an lín",
    "page": 26,
    "aliases": [
      "quotient rule differentiation"
    ]
  },
  {
    "id": "chain-rule",
    "section": "calculus",
    "name": "Chain Rule",
    "nameGa": "Cuingriail",
    "page": 26,
    "aliases": [
      "chain rule differentiation"
    ]
  },
  {
    "id": "integrals-table",
    "section": "calculus",
    "name": "Integrals",
    "nameGa": "Suimeálaithe",
    "page": 27,
    "aliases": [
      "integral table",
      "integration table",
      "standard integrals"
    ]
  },
  {
    "id": "integration-by-parts",
    "section": "calculus",
    "name": "Integration by Parts",
    "nameGa": "Suimeáil ina mireanna",
    "page": 27,
    "aliases": [
      "integration by parts formula"
    ]
  },
  {
    "id": "newton-raphson",
    "section": "calculus",
    "name": "Newton-Raphson Iteration",
    "nameGa": "Atriall Newton-Raphson",
    "page": 28,
    "aliases": [
      "newton raphson method",
      "newton raphson formula"
    ]
  },
  {
    "id": "taylor-series",
    "section": "calculus",
    "name": "Taylor Series",
    "nameGa": "Sraith Taylor",
    "page": 28,
    "aliases": [
      "taylor series formula",
      "taylor series expansion"
    ]
  },
  {
    "id": "maclaurin-series",
    "section": "calculus",
    "name": "Maclaurin Series",
    "nameGa": "Sraith Maclaurin",
    "page": 28,
    "aliases": [
      "maclaurin series formula"
    ]
  },
  {
    "id": "volume-revolution",
    "section": "calculus",
    "name": "Volume of Solid of Revolution",
    "nameGa": "Toirt sholaid imrothlaithe",
    "page": 28,
    "aliases": [
      "volume of revolution formula",
      "solid of revolution about x axis"
    ]
  },
  {
    "id": "elasticity",
    "section": "economics",
    "name": "Elasticity",
    "nameGa": "Leaisteachas",
    "page": 29,
    "aliases": [
      "price elasticity of demand",
      "income elasticity of demand",
      "cross price elasticity",
      "price elasticity of supply",
      "ped",
      "yed",
      "pes"
    ]
  },
  {
    "id": "gdp-equation",
    "section": "economics",
    "name": "GDP Equation",
    "nameGa": "Cothromóid OTI",
    "page": 30,
    "aliases": [
      "gdp formula",
      "gross domestic product formula",
      "y=c+i+g+(x-m)"
    ]
  },
  {
    "id": "multipliers",
    "section": "economics",
    "name": "Multipliers",
    "nameGa": "Iolraitheoirí",
    "page": 30,
    "aliases": [
      "mpc mps mpm mpt",
      "multiplier formula",
      "marginal propensity to consume"
    ]
  },
  {
    "id": "compound-interest",
    "section": "financial-maths",
    "name": "Compound Interest",
    "nameGa": "Ús iolraithe",
    "page": 31,
    "aliases": [
      "compound interest formula"
    ]
  },
  {
    "id": "present-value",
    "section": "financial-maths",
    "name": "Present Value",
    "nameGa": "Luach láithreach",
    "page": 31,
    "aliases": [
      "present value formula"
    ]
  },
  {
    "id": "depreciation-reducing",
    "section": "financial-maths",
    "name": "Depreciation — Reducing Balance Method",
    "nameGa": "Dímheas — modh an chomhardaithe laghdaithigh",
    "page": 31,
    "aliases": [
      "reducing balance depreciation"
    ]
  },
  {
    "id": "depreciation-straight",
    "section": "financial-maths",
    "name": "Depreciation — Straight Line Method",
    "nameGa": "Dímheas — modh dronlíneach",
    "page": 31,
    "aliases": [
      "straight line depreciation"
    ]
  },
  {
    "id": "amortisation",
    "section": "financial-maths",
    "name": "Amortisation — Mortgages and Loans",
    "nameGa": "Amúchadh — morgáistí agus iasachtaí",
    "page": 32,
    "aliases": [
      "mortgage formula",
      "loan repayment formula",
      "amortization"
    ]
  },
  {
    "id": "apr",
    "section": "financial-maths",
    "name": "Annual Percentage Rate (APR)",
    "nameGa": "Ráta céadatánach bliantúil (RCB)",
    "page": 32,
    "aliases": [
      "apr formula",
      "annual percentage rate statutory formula"
    ]
  },
  {
    "id": "annual-rate-conversion",
    "section": "financial-maths",
    "name": "Converting to Annual Rate from Other Compounding Period",
    "nameGa": "Tiontú go dtí ráta bliantúil",
    "page": 33,
    "aliases": [
      "nominal to effective annual rate",
      "compounding period conversion"
    ]
  },
  {
    "id": "continuous-compounding",
    "section": "financial-maths",
    "name": "Continuous Compounding",
    "nameGa": "Iolrú leanúnach",
    "page": 33,
    "aliases": [
      "continuous compounding formula"
    ]
  },
  {
    "id": "mean",
    "section": "statistics",
    "name": "Mean",
    "nameGa": "An Meán",
    "page": 35,
    "aliases": [
      "mean formula",
      "average formula",
      "mean from a list of numbers",
      "mean from a frequency table"
    ]
  },
  {
    "id": "standard-deviation",
    "section": "statistics",
    "name": "Standard Deviation",
    "nameGa": "An Diall caighdeánach",
    "page": 35,
    "aliases": [
      "standard deviation formula",
      "sd formula",
      "std dev"
    ]
  },
  {
    "id": "probability-distributions",
    "section": "statistics",
    "name": "Probability Distributions (Poisson, Normal)",
    "nameGa": "Dáiltí dóchúlachta",
    "page": 36,
    "aliases": [
      "poisson distribution formula",
      "normal distribution formula",
      "gaussian distribution",
      "standardising formula",
      "z score formula"
    ]
  },
  {
    "id": "sampling",
    "section": "statistics",
    "name": "Sampling",
    "nameGa": "Sampláil",
    "page": 36,
    "aliases": [
      "standard error of the mean",
      "standard error of the proportion",
      "estimate population standard deviation"
    ]
  },
  {
    "id": "hypothesis-testing",
    "section": "statistics",
    "name": "Hypothesis Testing (z-test, t-test)",
    "nameGa": "Tástáil hipitéisí",
    "page": 37,
    "aliases": [
      "z test formula",
      "t test formula",
      "one sample z test",
      "two sample t test",
      "chi squared goodness of fit test",
      "significance of correlation coefficient",
      "pearson correlation test"
    ]
  },
  {
    "id": "normal-distribution-table",
    "section": "statistics",
    "name": "Probabilities for the Standard Normal Distribution",
    "nameGa": "Dóchúlachtaí don dáileadh normalach caighdeánach",
    "page": 38,
    "aliases": [
      "z table",
      "standard normal table",
      "normal distribution table"
    ]
  },
  {
    "id": "chi-squared-table",
    "section": "statistics",
    "name": "Chi-Squared Distribution",
    "nameGa": "Dáileadh chí-chearnaithe",
    "page": 40,
    "aliases": [
      "chi squared table",
      "chi squared critical values"
    ]
  },
  {
    "id": "student-t-table",
    "section": "statistics",
    "name": "Student's t-Distribution",
    "nameGa": "t-dháileadh Student",
    "page": 42,
    "aliases": [
      "t table",
      "student t distribution table",
      "t critical values"
    ]
  },
  {
    "id": "tukey-test",
    "section": "statistics",
    "name": "Tukey Quick Test (Compact Form)",
    "nameGa": "Mearthástáil Tukey",
    "page": 44,
    "aliases": [
      "tukey test",
      "tukey quick test"
    ]
  },
  {
    "id": "spearman-correlation",
    "section": "statistics",
    "name": "Spearman's Rank-Order Correlation Coefficient",
    "nameGa": "Comhéifeacht Spearman",
    "page": 44,
    "aliases": [
      "spearmans rank correlation",
      "spearman correlation coefficient"
    ]
  },
  {
    "id": "mann-whitney",
    "section": "statistics",
    "name": "Mann-Whitney U-Test",
    "nameGa": "U-thástáil Mann-Whitney",
    "page": 45,
    "aliases": [
      "mann whitney u test",
      "mann whitney table"
    ]
  },
  {
    "id": "si-units",
    "section": "units-measurement",
    "name": "Base and Derived Units",
    "nameGa": "Aonaid tomhais",
    "page": 46,
    "aliases": [
      "si base units",
      "derived units",
      "newton definition kg m s"
    ]
  },
  {
    "id": "prefixes",
    "section": "units-measurement",
    "name": "Prefixes",
    "nameGa": "Réimíreanna",
    "page": 47,
    "aliases": [
      "metric prefixes",
      "kilo mega giga milli micro nano",
      "unit prefixes table"
    ]
  },
  {
    "id": "physical-constants-table",
    "section": "physical-constants",
    "name": "Fundamental Physical Constants",
    "nameGa": "Tairisigh bhunúsacha fisiceacha",
    "page": 48,
    "aliases": [
      "speed of light",
      "planck constant",
      "boltzmann constant",
      "avogadros number",
      "avogadro constant",
      "electron mass",
      "electron volt",
      "gravitational constant",
      "permittivity of free space",
      "permeability of free space",
      "faraday constant",
      "universal gas constant"
    ]
  },
  {
    "id": "leptons-mesons-baryons",
    "section": "particle-physics",
    "name": "Leptons, Mesons, Baryons",
    "nameGa": "Fisic cháithnín",
    "page": 50,
    "aliases": [
      "particle physics table",
      "leptons",
      "mesons",
      "baryons",
      "electron neutrino muon tau"
    ]
  },
  {
    "id": "quarks",
    "section": "particle-physics",
    "name": "Quarks",
    "nameGa": "Cuarc",
    "page": 51,
    "aliases": [
      "quarks table",
      "up down strange charm top bottom quark"
    ]
  },
  {
    "id": "linear-motion",
    "section": "mechanics",
    "name": "Linear Motion with Constant Acceleration",
    "nameGa": "Gluaisne lineach faoi luasghéarú tairiseach",
    "page": 53,
    "aliases": [
      "suvat equations",
      "equations of motion",
      "v=u+at",
      "kinematics equations"
    ]
  },
  {
    "id": "relative-motion",
    "section": "mechanics",
    "name": "Relative Motion",
    "nameGa": "Gluaisne choibhneasta",
    "page": 53,
    "aliases": [
      "relative velocity",
      "relative displacement",
      "relative acceleration"
    ]
  },
  {
    "id": "collisions",
    "section": "mechanics",
    "name": "Collisions",
    "nameGa": "Imbhuailtí",
    "page": 54,
    "aliases": [
      "momentum formula",
      "newtons experimental law",
      "conservation of momentum",
      "impulse formula",
      "coefficient of restitution"
    ]
  },
  {
    "id": "circular-motion",
    "section": "mechanics",
    "name": "Motion in a Circle",
    "nameGa": "Gluaisne i gciorcal",
    "page": 54,
    "aliases": [
      "centripetal acceleration",
      "centripetal force",
      "angular velocity formula",
      "circular motion formula"
    ]
  },
  {
    "id": "centres-of-gravity",
    "section": "mechanics",
    "name": "Centres of Gravity",
    "nameGa": "Meáchanlár",
    "page": 55,
    "aliases": [
      "centre of gravity formula",
      "centroid formula",
      "centre of mass hemisphere cone"
    ]
  },
  {
    "id": "moments-of-inertia",
    "section": "mechanics",
    "name": "Moments of Inertia",
    "nameGa": "Móiminti táimhe",
    "page": 56,
    "aliases": [
      "moment of inertia formula",
      "moment of inertia rod disc hoop sphere",
      "parallel axis theorem",
      "perpendicular axis theorem"
    ]
  },
  {
    "id": "rotating-bodies",
    "section": "mechanics",
    "name": "Rotating Bodies",
    "nameGa": "Coirp rothlacha",
    "page": 57,
    "aliases": [
      "angular momentum formula",
      "torque formula",
      "moment of a force",
      "rotational kinetic energy"
    ]
  },
  {
    "id": "shm",
    "section": "mechanics",
    "name": "Simple Harmonic Motion",
    "nameGa": "Gluaisne armónach shimplí",
    "page": 57,
    "aliases": [
      "shm formula",
      "simple harmonic motion formula",
      "simple pendulum formula",
      "compound pendulum formula",
      "period of a pendulum"
    ]
  },
  {
    "id": "energy-work",
    "section": "mechanics",
    "name": "Energy and Work",
    "nameGa": "Fuinneamh agus obair",
    "page": 58,
    "aliases": [
      "work formula",
      "power formula",
      "percentage efficiency",
      "potential energy formula",
      "kinetic energy formula",
      "conservation of energy",
      "mass energy equivalence",
      "e=mc2"
    ]
  },
  {
    "id": "gravitation",
    "section": "mechanics",
    "name": "Gravitation",
    "nameGa": "Imtharraingt",
    "page": 59,
    "aliases": [
      "newtons law of gravitation",
      "weight formula",
      "acceleration due to gravity",
      "gravitational field strength",
      "period of a satellite"
    ]
  },
  {
    "id": "forces-materials",
    "section": "mechanics",
    "name": "Forces and Materials",
    "nameGa": "Fórsaí agus ábhair",
    "page": 60,
    "aliases": [
      "hookes law",
      "stress formula",
      "strain formula",
      "youngs modulus",
      "density formula",
      "coefficient of friction",
      "pressure formula",
      "pressure in a fluid",
      "boyles law"
    ]
  },
  {
    "id": "heat-temperature",
    "section": "heat-temp",
    "name": "Heat and Temperature",
    "nameGa": "Teas agus tocht",
    "page": 61,
    "aliases": [
      "celsius to kelvin",
      "specific heat capacity formula",
      "latent heat formula",
      "thermal conductivity",
      "thermal resistivity",
      "r-value",
      "u-value"
    ]
  },
  {
    "id": "light-sound",
    "section": "light-sound",
    "name": "Light and Sound",
    "nameGa": "Solas agus fuaim",
    "page": 62,
    "aliases": [
      "velocity of a wave formula",
      "doppler effect formula",
      "fundamental frequency of a stretched string",
      "refractive index formula",
      "diffraction grating formula",
      "energy of a photon"
    ]
  },
  {
    "id": "geometric-optics",
    "section": "geometric-optics",
    "name": "Geometric Optics",
    "nameGa": "Optaic gheoiméadrach",
    "page": 63,
    "aliases": [
      "mirror formula",
      "lens formula",
      "magnification formula",
      "power of a lens",
      "thin lenses in contact"
    ]
  },
  {
    "id": "electricity-1",
    "section": "electricity",
    "name": "Electricity — Coulomb's Law, Fields, Resistance",
    "nameGa": "Leictreachas",
    "page": 64,
    "aliases": [
      "coulombs law",
      "electric field strength formula",
      "potential difference formula",
      "resistance formula",
      "ohms law",
      "resistivity formula",
      "resistors in series",
      "resistors in parallel",
      "wheatstone bridge",
      "joules law"
    ]
  },
  {
    "id": "electricity-2",
    "section": "electricity",
    "name": "Electricity — Power, AC, Capacitance, Magnetism",
    "nameGa": "Leictreachas 2",
    "page": 65,
    "aliases": [
      "power formula electrical",
      "force on a current carrying conductor",
      "force on a charged particle",
      "induced emf formula",
      "rms voltage and current",
      "capacitance formula",
      "parallel plate capacitor",
      "energy stored in a capacitor",
      "magnetic flux formula",
      "transformer formula"
    ]
  },
  {
    "id": "radioactivity",
    "section": "radioactivity",
    "name": "Radioactivity",
    "nameGa": "Radaighníomhaíocht",
    "page": 66,
    "aliases": [
      "activity formula",
      "law of radioactive decay",
      "half life formula",
      "mass energy equivalence"
    ]
  },
  {
    "id": "chemistry-constants",
    "section": "chemistry-constants",
    "name": "Chemistry Constants",
    "nameGa": "Ceimic",
    "page": 67,
    "aliases": [
      "standard temperature and pressure",
      "stp",
      "molar volume",
      "ph formula",
      "ionic product of water",
      "universal gas equation",
      "pv=nrt",
      "atomic mass unit"
    ]
  },
  {
    "id": "physical-quantities-symbols",
    "section": "physical-quantities",
    "name": "Symbols & Units of Common Physical Quantities",
    "nameGa": "Siombailí do chainníochtaí fisiceacha coitianta",
    "page": 68,
    "aliases": [
      "units table",
      "si unit of a quantity",
      "symbol for a physical quantity"
    ]
  },
  {
    "id": "switches",
    "section": "circuit-symbols",
    "name": "Switches",
    "nameGa": "Lasca",
    "page": 76,
    "aliases": [
      "switch symbol",
      "push to make switch",
      "spst spdt dpdt switch symbol",
      "relay symbol"
    ]
  },
  {
    "id": "conductors",
    "section": "circuit-symbols",
    "name": "Conductors",
    "nameGa": "Seoltóirí",
    "page": 77,
    "aliases": [
      "wire junction symbol",
      "crossing wires symbol"
    ]
  },
  {
    "id": "power-supply",
    "section": "circuit-symbols",
    "name": "Power Supply",
    "nameGa": "Soláthar cumhachta",
    "page": 77,
    "aliases": [
      "battery symbol",
      "cell symbol",
      "dc supply symbol",
      "ac supply symbol",
      "photovoltaic cell symbol",
      "transformer symbol",
      "fuse symbol",
      "earth symbol"
    ]
  },
  {
    "id": "resistors-symbols",
    "section": "circuit-symbols",
    "name": "Resistors",
    "nameGa": "Friotóirí",
    "page": 78,
    "aliases": [
      "resistor symbol",
      "variable resistor symbol",
      "rheostat symbol",
      "potential divider symbol",
      "thermistor symbol",
      "ldr symbol",
      "light dependent resistor symbol"
    ]
  },
  {
    "id": "capacitors-symbols",
    "section": "circuit-symbols",
    "name": "Capacitors",
    "nameGa": "Toilleoirí",
    "page": 78,
    "aliases": [
      "capacitor symbol",
      "electrolytic capacitor symbol",
      "variable capacitor symbol"
    ]
  },
  {
    "id": "diodes-symbols",
    "section": "circuit-symbols",
    "name": "Diodes",
    "nameGa": "Dé-óidí",
    "page": 79,
    "aliases": [
      "diode symbol",
      "zener diode symbol",
      "photodiode symbol",
      "led symbol"
    ]
  },
  {
    "id": "meters-symbols",
    "section": "circuit-symbols",
    "name": "Meters",
    "nameGa": "Méadair",
    "page": 79,
    "aliases": [
      "voltmeter symbol",
      "ammeter symbol",
      "galvanometer symbol",
      "ohmmeter symbol",
      "oscilloscope symbol"
    ]
  },
  {
    "id": "transistors-symbols",
    "section": "circuit-symbols",
    "name": "Transistors & Amplification",
    "nameGa": "Trasraitheoirí agus aimpliú",
    "page": 80,
    "aliases": [
      "transistor symbol",
      "npn transistor symbol",
      "jfet symbol",
      "phototransistor symbol",
      "amplifier symbol"
    ]
  },
  {
    "id": "audio-symbols",
    "section": "circuit-symbols",
    "name": "Audio",
    "nameGa": "Fuaim",
    "page": 80,
    "aliases": [
      "microphone symbol",
      "loudspeaker symbol",
      "buzzer symbol",
      "piezoelectric transducer symbol",
      "bell symbol"
    ]
  },
  {
    "id": "lamps-symbols",
    "section": "circuit-symbols",
    "name": "Lamps",
    "nameGa": "Lampaí",
    "page": 81,
    "aliases": [
      "filament lamp symbol",
      "signal lamp symbol",
      "neon lamp symbol"
    ]
  },
  {
    "id": "other-devices-symbols",
    "section": "circuit-symbols",
    "name": "Other Devices",
    "nameGa": "Feistí eile",
    "page": 81,
    "aliases": [
      "motor symbol",
      "heater symbol",
      "inductor symbol"
    ]
  },
  {
    "id": "logic-gates-symbols",
    "section": "circuit-symbols",
    "name": "Logic Gates",
    "nameGa": "Geataí loighce",
    "page": 82,
    "aliases": [
      "logic gate symbols",
      "or gate",
      "and gate",
      "not gate",
      "nand gate",
      "nor gate symbol"
    ]
  },
  {
    "id": "periodic-table",
    "section": "elements",
    "name": "Periodic Table of the Elements",
    "nameGa": "Tábla peiriadach na ndúl",
    "page": 84,
    "aliases": [
      "periodic table"
    ]
  },
  {
    "id": "ionisation-energies",
    "section": "elements",
    "name": "First Ionisation Energies of the Elements",
    "nameGa": "Fuinneamh céadianúcháin na ndúl",
    "page": 85,
    "aliases": [
      "first ionisation energy table",
      "ionization energy of elements"
    ]
  },
  {
    "id": "electronegativity",
    "section": "elements",
    "name": "Electronegativity Values of the Elements",
    "nameGa": "Luachanna leictridhiúltachta na ndúl",
    "page": 86,
    "aliases": [
      "electronegativity table",
      "pauling scale"
    ]
  },
  {
    "id": "lanthanoid-actinoid",
    "section": "elements",
    "name": "The Lanthanoid and Actinoid Series",
    "nameGa": "An tSraith Lantanóideach agus an tSraith Achtanóideach",
    "page": 87,
    "aliases": [
      "lanthanides table",
      "actinides table",
      "lanthanoid series",
      "actinoid series"
    ]
  },
  {
    "id": "table-of-nuclides",
    "section": "elements",
    "name": "Table of Nuclides",
    "nameGa": "Tábla na núiclídí",
    "page": 88,
    "aliases": [
      "nuclides table",
      "isotope abundance table",
      "isotope mass table",
      "isotopic abundance"
    ]
  },
  {
    "id": "elements-by-symbol",
    "section": "elements",
    "name": "Elements, Sorted by Symbol",
    "nameGa": "Dúile, sórtaithe de réir na siombailí",
    "page": 96,
    "aliases": [
      "element symbols list",
      "chemical symbols alphabetical",
      "list of elements by symbol"
    ]
  }
];
function normalize(s:string){return s.toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();}
function hasWords(h:string,n:string){return (' '+h+' ').includes(' '+n+' ');}
export function searchFormula(query:string){
 const q=normalize(query);if(!q)return [];
 const words=q.split(' ').filter(Boolean);
 return entries.map(entry=>{let score=0;for(const value of [entry.name,entry.nameGa,entry.id.replace(/-/g,' '),...entry.aliases]){
  const n=normalize(value);if(!n)continue;const terms=new Set(n.split(' ').filter(Boolean));
  const overlap=words.filter(w=>w.length>2&&terms.has(w)).length;
  score=Math.max(score,n===q?100:n.includes(q)||hasWords(q,n)?70+Math.min(20,n.length):Math.round(45*overlap/words.length));
 }return {entry,score};}).filter(r=>r.score>=45).sort((a,b)=>b.score-a.score);
}
export function entryForPage(page:number){return entries.find(e=>e.page===page)??entries.filter(e=>e.page<=page).sort((a,b)=>b.page-a.page)[0]??null;}
