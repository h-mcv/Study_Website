export type AssociationCategory={name:string;words:(string|[string,string])[]};
export type AssociationLevel={id:string;title:string;categories:AssociationCategory[]};
export type AssociationSubject={id:string;title:string;icon:string;levels:AssociationLevel[]};
const assocCat=(name:string,words:AssociationCategory['words']):AssociationCategory=>({name,words});
export const WORDASSOC_CLASSIC_LEVELS:AssociationLevel[] = [
                { id: 'c1', title: 'Everyday Basics', categories: [
                    assocCat('Pets', [['Dog','🐶'],['Cat','🐱'],['Hamster','🐹'],['Rabbit','🐰'],['Goldfish','🐠']]),
                    assocCat('Family Members', ['Mother','Father','Sister','Brother','Grandma']),
                    assocCat('Desserts', [['Cake','🍰'],['Donut','🍩'],['Ice Cream','🍦'],['Pie','🥧'],['Brownie','🍫']]),
                    assocCat('Fruits', [['Apple','🍎'],['Banana','🍌'],['Grape','🍇'],['Orange','🍊'],['Mango','🥭']]),
                ]},
                { id: 'c2', title: 'Around the House', categories: [
                    assocCat('Kitchen Items', ['Kettle','Toaster','Fridge','Oven','Blender']),
                    assocCat('Furniture', ['Sofa','Table','Wardrobe','Bed','Desk']),
                    assocCat('Cleaning', ['Mop','Broom','Hoover','Sponge','Duster']),
                    assocCat('Cozy', ['Blanket','Candle','Pillow','Slippers','Fireplace']),
                ]},
                { id: 'c3', title: 'Nature & Animals', categories: [
                    assocCat('Ocean Animals', [['Shark','🦈'],['Dolphin','🐬'],['Octopus','🐙'],['Crab','🦀'],['Whale','🐋']]),
                    assocCat('Birds', ['Eagle',['Parrot','🦜'],['Owl','🦉'],'Sparrow',['Flamingo','🦩']]),
                    assocCat('Weather', [['Rain','🌧️'],['Snow','❄️'],['Sunny','☀️'],['Windy','🌬️'],['Storm','⛈️']]),
                    assocCat('Flowers', [['Rose','🌹'],['Tulip','🌷'],'Daisy',['Sunflower','🌻'],'Lily']),
                ]},
                { id: 'c4', title: 'Around Town', categories: [
                    assocCat('Shops', ['Bakery','Pharmacy','Butcher','Bookshop','Florist']),
                    assocCat('Transport', [['Bus','🚌'],['Train','🚆'],['Bicycle','🚲'],['Taxi','🚕'],['Plane','✈️']]),
                    assocCat('Jobs', ['Doctor','Teacher','Chef','Builder','Nurse']),
                    assocCat('Buildings', ['School','Hospital','Library','Cinema','Church']),
                ]},
                { id: 'c5', title: 'Food & Drink', categories: [
                    assocCat('Breakfast', ['Toast','Cereal','Pancakes',['Eggs','🍳'],'Porridge']),
                    assocCat('Drinks', [['Coffee','☕'],'Tea',['Juice','🧃'],['Water','💧'],['Milk','🥛']]),
                    assocCat('Takeaway', [['Pizza','🍕'],['Burger','🍔'],'Chips',['Sushi','🍣'],'Kebab']),
                    assocCat('Vegetables', [['Carrot','🥕'],['Potato','🥔'],['Broccoli','🥦'],'Onion','Pepper']),
                ]},
                { id: 'c6', title: 'Sports & Hobbies', categories: [
                    assocCat('Sports', [['Football','⚽'],['Rugby','🏉'],['Tennis','🎾'],['Swimming','🏊'],['Golf','⛳']]),
                    assocCat('Music Genres', ['Pop','Rock','Jazz','Hip-Hop','Classical']),
                    assocCat('Games', [['Chess','♟️'],['Cards','🃏'],'Darts',['Bowling','🎳'],'Pool']),
                    assocCat('School Subjects', ['Maths','English','Art','Science','History']),
                ]},
                { id: 'c7', title: 'Feelings & Occasions', categories: [
                    assocCat('Emotions', [['Happy','😊'],['Sad','😢'],['Angry','😠'],['Excited','🤩'],['Nervous','😬']]),
                    assocCat('Relatives', ['Uncle','Aunt','Cousin','Nephew','Niece']),
                    assocCat('Occasions', [['Birthday','🎂'],['Wedding','💍'],['Christmas','🎄'],['Halloween','🎃'],['Graduation','🎓']]),
                    assocCat('Colours', ['Red','Blue','Green','Yellow','Purple']),
                ]},
                { id: 'c8', title: 'Travel & World', categories: [
                    assocCat('Countries', [['Ireland','🇮🇪'],['France','🇫🇷'],['Spain','🇪🇸'],['Italy','🇮🇹'],['Japan','🇯🇵']]),
                    assocCat('Holiday Items', [['Suitcase','🧳'],'Passport',['Sunscreen','🧴'],['Camera','📷'],['Map','🗺️']]),
                    assocCat('Continents', ['Europe','Asia','Africa',['America','🌎'],'Oceania']),
                    assocCat('Seasons', [['Spring','🌱'],['Summer','☀️'],['Autumn','🍂'],['Winter','❄️']]),
                ]},
            ];
export const WORDASSOC_SUBJECTS:AssociationSubject[] = [
                { id: 'economics', title: 'Economics', icon: '📈', levels: [
                    { id: 'economics-l1', title: 'Level 1', categories: [
                        assocCat('Factors That Affect Demand', ['Price','Income','Tastes','Population','Substitutes']),
                        assocCat('Effects of Inflation', ['Wage Demands','Less Saving','Menu Costs','Export Decline','Uncertainty']),
                        assocCat('Factors of Production', ['Land','Labour','Capital','Enterprise']),
                        assocCat('Canons of Taxation', ['Equity','Certainty','Convenience','Economy']),
                    ]},
                    { id: 'economics-l2', title: 'Level 2', categories: [
                        assocCat('Types of Unemployment', ['Structural','Frictional','Seasonal','Cyclical','Technological']),
                        assocCat('Market Structures', ['Monopoly','Oligopoly','Duopoly','Competition']),
                        assocCat('EU Institutions', ['Commission','Parliament','Council','ECB']),
                        assocCat('Types of Tax', ['Income Tax','VAT','Corporation Tax','Excise']),
                    ]},
                ]},
                { id: 'business', title: 'Business', icon: '💼', levels: [
                    { id: 'business-l1', title: 'Level 1', categories: [
                        assocCat('Sources of Finance', ['Bank Loan','Overdraft','Leasing','Debenture','Share Capital']),
                        assocCat('Marketing Mix', ['Price','Product','Place','Promotion']),
                        assocCat('Types of Business', ['Sole Trader','Partnership','Co-op','Company']),
                        assocCat('Management Skills', ['Planning','Organising','Leading','Controlling','Motivating']),
                    ]},
                    { id: 'business-l2', title: 'Level 2', categories: [
                        assocCat('Insurance Types', ['Life','Fire','Motor','Liability']),
                        assocCat('Economic Sectors', ['Primary','Secondary','Tertiary','Quaternary']),
                        assocCat('Stakeholders', ['Shareholders','Employees','Customers','Government','Suppliers']),
                        assocCat('Recruitment Methods', ['Internal','Advertising','Agency','Networking']),
                    ]},
                ]},
                { id: 'biology', title: 'Biology', icon: '🧬', levels: [
                    { id: 'biology-l1', title: 'Level 1', categories: [
                        assocCat('Cell Organelles', ['Nucleus','Mitochondria','Ribosome','Chloroplast','Golgi Body']),
                        assocCat('Blood Components', ['Plasma','Red Cells','White Cells','Platelets']),
                        assocCat('Human Organs', ['Heart','Liver','Kidney','Lungs','Brain']),
                        assocCat('Plant Parts', ['Root','Stem','Leaf','Flower','Seed']),
                    ]},
                    { id: 'biology-l2', title: 'Level 2', categories: [
                        assocCat('Types of Joints', ['Hinge','Ball-Socket','Pivot','Gliding']),
                        assocCat('Food Tests', ["Iodine","Benedict's",'Biuret','Ethanol']),
                        assocCat('Microorganism Types', ['Bacteria','Fungi','Virus','Protista']),
                        assocCat('Stages of Mitosis', ['Prophase','Metaphase','Anaphase','Telophase']),
                    ]},
                ]},
                { id: 'chemistry', title: 'Chemistry', icon: '🧪', levels: [
                    { id: 'chemistry-l1', title: 'Level 1', categories: [
                        assocCat('States of Matter', ['Solid','Liquid','Gas','Plasma']),
                        assocCat('Types of Bonding', ['Ionic','Covalent','Metallic','Hydrogen']),
                        assocCat('Lab Equipment', ['Beaker','Burette','Pipette','Flask','Funnel']),
                        assocCat('Periodic Table Groups', ['Alkali Metals','Halogens','Noble Gases','Transition Metals']),
                    ]},
                    { id: 'chemistry-l2', title: 'Level 2', categories: [
                        assocCat('Types of Reactions', ['Neutralisation','Oxidation','Reduction','Precipitation']),
                        assocCat('Separation Techniques', ['Filtration','Distillation','Chromatography','Evaporation']),
                        assocCat('Fossil Fuels', ['Coal','Oil','Natural Gas','Peat']),
                        assocCat('Common Gases', ['Oxygen','Hydrogen','Carbon Dioxide','Chlorine']),
                    ]},
                ]},
                { id: 'physics', title: 'Physics', icon: '⚛️', levels: [
                    { id: 'physics-l1', title: 'Level 1', categories: [
                        assocCat('Units of Measurement', ['Newton','Joule','Watt','Pascal','Ohm']),
                        assocCat('Forms of Energy', ['Kinetic','Potential','Thermal','Electrical','Nuclear']),
                        assocCat('Electrical Components', ['Resistor','Capacitor','Diode','Battery','Switch']),
                        assocCat('Types of Waves', ['Sound','Light','Radio','Microwave']),
                    ]},
                    { id: 'physics-l2', title: 'Level 2', categories: [
                        assocCat('Simple Machines', ['Lever','Pulley','Wedge','Screw']),
                        assocCat('Forces', ['Gravity','Friction','Tension','Upthrust','Magnetic']),
                        assocCat('Optical Instruments', ['Microscope','Telescope','Periscope','Camera']),
                        assocCat('Renewable Energy', ['Solar','Wind','Hydro','Geothermal','Biomass']),
                    ]},
                ]},
                { id: 'geography', title: 'Geography', icon: '🌍', levels: [
                    { id: 'geography-l1', title: 'Level 1', categories: [
                        assocCat('Rock Types', ['Igneous','Sedimentary','Metamorphic']),
                        assocCat('River Landforms', ['Waterfall','Meander','Delta','Levee','Oxbow Lake']),
                        assocCat('Types of Settlement', ['Urban','Rural','Suburban','Fringe']),
                        assocCat('Economic Activities', ['Primary','Secondary','Tertiary','Quaternary']),
                    ]},
                    { id: 'geography-l2', title: 'Level 2', categories: [
                        assocCat('Weather Instruments', ['Barometer','Thermometer','Anemometer','Rain Gauge']),
                        assocCat('Population Terms', ['Birth Rate','Death Rate','Migration','Density']),
                        assocCat('Volcanic Features', ['Crater','Magma','Lava','Vent','Caldera']),
                        assocCat('Renewable Energy', ['Wind','Wave','Solar','Hydro']),
                    ]},
                ]},
                { id: 'history', title: 'History', icon: '🏛️', levels: [
                    { id: 'history-l1', title: 'Level 1', categories: [
                        assocCat('WWI Causes', ['Entente','Alliance','Nationalism','Militarism']),
                        assocCat('1916 Rising Leaders', ['Pearse','Connolly','Clarke','MacDonagh','Plunkett']),
                        assocCat('Cold War Terms', ['Iron Curtain','Containment','Arms Race','Détente']),
                        assocCat('Government Branches', ['Executive','Legislature','Judiciary']),
                    ]},
                    { id: 'history-l2', title: 'Level 2', categories: [
                        assocCat('Nazi Germany Terms', ['Gestapo','Propaganda','Führer','Reich']),
                        assocCat('US Civil Rights Figures', ['King','Parks','Malcolm X']),
                        assocCat('Irish Free State Events', ['Treaty','Civil War','Partition','Boundary Comm.']),
                        assocCat('WWII Key Events', ['Blitz','D-Day','Holocaust','Pearl Harbor']),
                    ]},
                ]},
                { id: 'homeec', title: 'Home Economics', icon: '🍳', levels: [
                    { id: 'homeec-l1', title: 'Level 1', categories: [
                        assocCat('Food Nutrients', ['Protein','Carbohydrate','Fat','Vitamin','Mineral']),
                        assocCat('Kitchen Equipment', ['Whisk','Sieve','Grater','Ladle','Spatula']),
                        assocCat('Cooking Methods', ['Boiling','Grilling','Frying','Steaming','Roasting']),
                        assocCat('Textile Fibres', ['Cotton','Wool','Silk','Polyester','Linen']),
                    ]},
                    { id: 'homeec-l2', title: 'Level 2', categories: [
                        assocCat('Food Preservation', ['Freezing','Canning','Drying','Pickling','Smoking']),
                        assocCat('Meal Planning Factors', ['Budget','Time','Skill','Occasion','Nutrition']),
                        assocCat('Family Types', ['Nuclear','Extended','Blended','Single-Parent']),
                        assocCat('Household Bills', ['Electricity','Rent','Insurance','Broadband']),
                    ]},
                ]},
                { id: 'accounting', title: 'Accounting', icon: '📊', levels: [
                    { id: 'accounting-l1', title: 'Level 1', categories: [
                        assocCat('Financial Statements', ['Balance Sheet','Trading A/c','P&L','Cash Flow']),
                        assocCat('Ledger Account Types', ['Assets','Liabilities','Capital','Expenses','Revenue']),
                        assocCat('Depreciation Methods', ['Straight Line','Reducing Balance','Revaluation']),
                        assocCat('Users of Accounts', ['Owners','Employees','Government','Investors','Suppliers']),
                    ]},
                    { id: 'accounting-l2', title: 'Level 2', categories: [
                        assocCat('Current Assets', ['Stock','Debtors','Cash','Bank']),
                        assocCat('Current Liabilities', ['Creditors','Overdraft','Accruals']),
                        assocCat('Types of Capital', ['Authorised','Issued','Called-up','Paid-up']),
                        assocCat('Club Accounts Terms', ['Subscriptions','Receipts','Payments','Donations']),
                    ]},
                ]},
            ];

// Additional handcrafted levels; existing IDs and saved completion records are preserved.
WORDASSOC_SUBJECTS.push({"id":"maths","title":"Maths","icon":"📐","levels":[]});
WORDASSOC_SUBJECTS.push({"id":"appliedmaths","title":"Applied Maths","icon":"📈","levels":[]});
WORDASSOC_SUBJECTS.push({"id":"english","title":"English","icon":"📚","levels":[]});
WORDASSOC_SUBJECTS.push({"id":"music","title":"Music","icon":"🎵","levels":[]});
WORDASSOC_SUBJECTS.push({"id":"spanish","title":"Spanish","icon":"🇪🇸","levels":[]});
WORDASSOC_SUBJECTS.push({"id":"french","title":"French","icon":"🇫🇷","levels":[]});
WORDASSOC_SUBJECTS.push({"id":"german","title":"German","icon":"🇩🇪","levels":[]});
WORDASSOC_SUBJECTS.push({"id":"irish","title":"Irish","icon":"🇮🇪","levels":[]});
WORDASSOC_CLASSIC_LEVELS.push({"id":"extra-classic-travel","title":"Around the world","categories":[{"name":"Irish cities","words":["Dublin","Cork","Galway","Limerick","Waterford"]},{"name":"European capitals","words":["Paris","Rome","Madrid","Oslo","Vienna"]},{"name":"Railway terms","words":["Platform","Carriage","Signal","Track","Timetable"]},{"name":"Airport terms","words":["Runway","Terminal","Boarding pass","Baggage carousel","Gate"]}]});
WORDASSOC_CLASSIC_LEVELS.push({"id":"extra-classic-creative","title":"Arts and crafts","categories":[{"name":"Painting media","words":["Watercolour","Gouache","Acrylic","Oil paint","Tempera"]},{"name":"Sewing tools","words":["Needle","Thimble","Pins","Seam ripper","Tape measure"]},{"name":"Pottery terms","words":["Kiln","Glaze","Clay","Slip","Wheel"]},{"name":"Photography terms","words":["Aperture","Shutter","Tripod","Exposure","Viewfinder"]}]});
WORDASSOC_CLASSIC_LEVELS.push({"id":"extra-classic-space","title":"Beyond Earth","categories":[{"name":"Rocky planets","words":["Mercury","Venus","Earth","Mars"]},{"name":"Giant planets","words":["Jupiter","Saturn","Uranus","Neptune"]},{"name":"Space equipment","words":["Telescope","Satellite","Rocket","Space suit","Space probe"]},{"name":"Constellations","words":["Orion","Cassiopeia","Ursa Major","Crux","Lyra"]}]});
WORDASSOC_CLASSIC_LEVELS.push({"id":"extra-classic-games","title":"Game night","categories":[{"name":"Chess pieces","words":["King","Queen","Rook","Bishop","Knight"]},{"name":"Card suits","words":["Hearts","Spades","Diamonds","Clubs"]},{"name":"Athletics events","words":["Sprint","Hurdles","Long jump","Discus","Pole vault"]},{"name":"Puzzle types","words":["Sudoku","Crossword","Anagram","Word search","Jigsaw"]}]});
WORDASSOC_CLASSIC_LEVELS.push({"id":"extra-classic-food","title":"World kitchen","categories":[{"name":"Pasta shapes","words":["Penne","Fusilli","Farfalle","Rigatoni","Orzo"]},{"name":"Herbs","words":["Basil","Thyme","Parsley","Rosemary","Dill"]},{"name":"Spices","words":["Cumin","Cinnamon","Cloves","Turmeric","Paprika"]},{"name":"Breads","words":["Baguette","Naan","Pitta","Brioche","Focaccia"]}]});
WORDASSOC_CLASSIC_LEVELS.push({"id":"extra-classic-music","title":"Sound and stage","categories":[{"name":"Woodwind","words":["Flute","Oboe","Clarinet","Bassoon","Piccolo"]},{"name":"Brass","words":["Trumpet","Trombone","Tuba","French horn","Cornet"]},{"name":"Strings","words":["Violin","Viola","Cello","Double bass","Harp"]},{"name":"Percussion","words":["Timpani","Triangle","Cymbals","Marimba","Snare drum"]}]});
WORDASSOC_SUBJECTS.find(subject=>subject.id==="economics")?.levels.push({"id":"extra-economics-macro","title":"Macroeconomics","categories":[{"name":"Fiscal policy tools","words":["Income tax","Government spending","Excise duty","VAT"]},{"name":"Monetary policy concepts","words":["Policy rate","Open market operations","Money supply","Quantitative easing"]},{"name":"Labour market terms","words":["Participation rate","Unemployment rate","Labour force","Vacancy"]},{"name":"Trade terms","words":["Tariff","Quota","Export","Import"]}]});
WORDASSOC_SUBJECTS.find(subject=>subject.id==="economics")?.levels.push({"id":"extra-economics-micro","title":"Microeconomics","categories":[{"name":"Market structures","words":["Monopoly","Oligopoly","Perfect competition","Monopolistic competition"]},{"name":"Cost measures","words":["Marginal cost","Average cost","Fixed cost","Variable cost"]},{"name":"Elasticity types","words":["Income elasticity","Cross elasticity","Price elasticity of supply","Price elasticity of demand"]},{"name":"Market failure examples","words":["Externality","Public good","Information asymmetry","Market power"]}]});
WORDASSOC_SUBJECTS.find(subject=>subject.id==="physics")?.levels.push({"id":"extra-physics-waves","title":"Waves and electricity","categories":[{"name":"Wave properties","words":["Wavelength","Frequency","Amplitude","Period"]},{"name":"Optical phenomena","words":["Refraction","Reflection","Diffraction","Dispersion"]},{"name":"Circuit components","words":["Resistor","Capacitor","Diode","Switch"]},{"name":"Electrical units","words":["Volt","Ampere","Ohm","Coulomb"]}]});
WORDASSOC_SUBJECTS.find(subject=>subject.id==="physics")?.levels.push({"id":"extra-physics-mechanics","title":"Mechanics","categories":[{"name":"Vector quantities","words":["Force","Velocity","Acceleration","Momentum"]},{"name":"Scalar quantities","words":["Mass","Time","Temperature","Energy"]},{"name":"SI derived units","words":["Newton","Joule","Watt","Pascal"]},{"name":"Energy stores","words":["Kinetic","Gravitational potential","Elastic potential","Chemical"]}]});
WORDASSOC_SUBJECTS.find(subject=>subject.id==="chemistry")?.levels.push({"id":"extra-chemistry-bonding","title":"Structure and bonding","categories":[{"name":"Halogens","words":["Fluorine","Chlorine","Bromine","Iodine"]},{"name":"Noble gases","words":["Helium","Neon","Argon","Krypton"]},{"name":"Separation methods","words":["Filtration","Distillation","Chromatography","Crystallisation"]},{"name":"Bond types","words":["Ionic","Covalent","Metallic","Hydrogen"]}]});
WORDASSOC_SUBJECTS.find(subject=>subject.id==="biology")?.levels.push({"id":"extra-biology-cells","title":"Cells and organisms","categories":[{"name":"Cell structures","words":["Nucleus","Ribosome","Mitochondrion","Golgi apparatus"]},{"name":"Plant tissues","words":["Xylem","Phloem","Epidermis","Mesophyll"]},{"name":"Blood components","words":["Plasma","Platelet","Red blood cell","White blood cell"]},{"name":"Biomolecules","words":["Carbohydrate","Lipid","Protein","Nucleic acid"]}]});
WORDASSOC_SUBJECTS.find(subject=>subject.id==="business")?.levels.push({"id":"extra-business-enterprise","title":"Enterprise and management","categories":[{"name":"Management functions","words":["Planning","Organising","Controlling","Leading"]},{"name":"Marketing mix","words":["Product","Price","Place","Promotion"]},{"name":"Business ownership","words":["Sole trader","Partnership","Private limited company","Cooperative"]},{"name":"Finance sources","words":["Overdraft","Term loan","Share capital","Retained earnings"]}]});
WORDASSOC_SUBJECTS.find(subject=>subject.id==="geography")?.levels.push({"id":"extra-geography-earth","title":"Earth systems","categories":[{"name":"Igneous rocks","words":["Basalt","Granite","Obsidian","Pumice"]},{"name":"Sedimentary rocks","words":["Limestone","Sandstone","Shale","Conglomerate"]},{"name":"Metamorphic rocks","words":["Marble","Slate","Quartzite","Gneiss"]},{"name":"River features","words":["Meander","Ox-bow lake","Delta","Waterfall"]}]});
WORDASSOC_SUBJECTS.find(subject=>subject.id==="history")?.levels.push({"id":"extra-history-sources","title":"Historical evidence","categories":[{"name":"Primary sources","words":["Diary","Original letter","Period photograph","Recorded eyewitness account"]},{"name":"Secondary sources","words":["Modern textbook","Later biography","Historical journal article","Modern documentary"]},{"name":"Historical analysis","words":["Bias","Context","Corroboration","Reliability"]},{"name":"Political systems","words":["Republic","Monarchy","Dictatorship","Federation"]}]});
WORDASSOC_SUBJECTS.find(subject=>subject.id==="homeec")?.levels.push({"id":"extra-homeec-nutrition","title":"Food science","categories":[{"name":"Minerals","words":["Calcium","Iron","Zinc","Iodine"]},{"name":"Fat-soluble vitamins","words":["Vitamin A","Vitamin D","Vitamin E","Vitamin K"]},{"name":"Carbohydrate examples","words":["Glucose","Fructose","Sucrose","Starch"]},{"name":"Food safety","words":["Refrigeration","Handwashing","Temperature probe","Cross-contamination prevention"]}]});
WORDASSOC_SUBJECTS.find(subject=>subject.id==="accounting")?.levels.push({"id":"extra-accounting-ratios","title":"Accounts and analysis","categories":[{"name":"Profitability ratios","words":["Gross margin","Net margin","Return on capital employed","Return on equity"]},{"name":"Liquidity measures","words":["Current ratio","Acid test ratio","Working capital","Cash ratio"]},{"name":"Non-current assets","words":["Premises","Machinery","Motor vehicles","Equipment"]},{"name":"Operating expenses","words":["Rent","Wages","Insurance","Advertising"]}]});
WORDASSOC_SUBJECTS.find(subject=>subject.id==="maths")?.levels.push({"id":"extra-maths-geometry","title":"Geometry and algebra","categories":[{"name":"Polygons","words":["Triangle","Quadrilateral","Pentagon","Hexagon"]},{"name":"Types of angle","words":["Acute","Obtuse","Reflex","Right"]},{"name":"Algebraic forms","words":["Linear","Quadratic","Cubic","Exponential"]},{"name":"Statistics measures","words":["Mean","Median","Mode","Range"]}]});
WORDASSOC_SUBJECTS.find(subject=>subject.id==="maths")?.levels.push({"id":"extra-maths-probability","title":"Statistics and probability","categories":[{"name":"Data displays","words":["Histogram","Bar chart","Scatter plot","Box plot"]},{"name":"Sampling methods","words":["Random","Systematic","Stratified","Cluster"]},{"name":"Probability terms","words":["Event","Outcome","Sample space","Complement"]},{"name":"Spread measures","words":["Variance","Standard deviation","Interquartile range","Mean absolute deviation"]}]});
WORDASSOC_SUBJECTS.find(subject=>subject.id==="appliedmaths")?.levels.push({"id":"extra-appliedmaths-modelling","title":"Mathematical modelling","categories":[{"name":"Motion variables","words":["Displacement","Velocity","Acceleration","Time"]},{"name":"Model elements","words":["Parameter","Assumption","Initial condition","Constraint"]},{"name":"Graph theory","words":["Vertex","Edge","Path","Cycle"]},{"name":"Numerical methods","words":["Euler method","Iteration","Finite difference","Bisection"]}]});
WORDASSOC_SUBJECTS.find(subject=>subject.id==="english")?.levels.push({"id":"extra-english-literature","title":"Literary techniques","categories":[{"name":"Sound techniques","words":["Alliteration","Assonance","Onomatopoeia","Consonance"]},{"name":"Figurative language","words":["Simile","Metaphor","Personification","Hyperbole"]},{"name":"Narrative viewpoint","words":["First person","Second person","Third person limited","Third person omniscient"]},{"name":"Poetic forms","words":["Sonnet","Ballad","Haiku","Ode"]}]});
WORDASSOC_SUBJECTS.find(subject=>subject.id==="music")?.levels.push({"id":"extra-music-theory","title":"Music theory","categories":[{"name":"Intervals","words":["Unison","Third","Fifth","Octave"]},{"name":"Tempo markings","words":["Largo","Adagio","Andante","Allegro"]},{"name":"Articulations","words":["Legato","Staccato","Tenuto","Marcato"]},{"name":"Cadences","words":["Perfect","Plagal","Imperfect","Interrupted"]}]});
WORDASSOC_SUBJECTS.find(subject=>subject.id==="spanish")?.levels.push({"id":"extra-spanish-everyday","title":"Spanish vocabulary","categories":[{"name":"Family","words":["Madre","Padre","Hermana","Hermano","Abuela"]},{"name":"Food","words":["Pan","Queso","Arroz","Pescado","Manzana"]},{"name":"Transport","words":["Tren","Avión","Coche","Autobús","Bicicleta"]},{"name":"Weather","words":["Lluvia","Nieve","Viento","Niebla","Sol"]}]});
WORDASSOC_SUBJECTS.find(subject=>subject.id==="french")?.levels.push({"id":"extra-french-everyday","title":"French vocabulary","categories":[{"name":"Family","words":["Mère","Père","Frère","Sœur","Grand-mère"]},{"name":"Food","words":["Pain","Fromage","Riz","Poisson","Pomme"]},{"name":"Transport","words":["Train","Avion","Voiture","Bus","Vélo"]},{"name":"Weather","words":["Pluie","Neige","Vent","Brouillard","Soleil"]}]});
WORDASSOC_SUBJECTS.find(subject=>subject.id==="german")?.levels.push({"id":"extra-german-everyday","title":"German vocabulary","categories":[{"name":"Family","words":["Mutter","Vater","Bruder","Schwester","Großmutter"]},{"name":"Food","words":["Brot","Käse","Reis","Fisch","Apfel"]},{"name":"Transport","words":["Zug","Flugzeug","Auto","Bus","Fahrrad"]},{"name":"Weather","words":["Regen","Schnee","Wind","Nebel","Sonne"]}]});
WORDASSOC_SUBJECTS.find(subject=>subject.id==="irish")?.levels.push({"id":"extra-irish-everyday","title":"Irish vocabulary","categories":[{"name":"Family","words":["Máthair","Athair","Deartháir","Deirfiúr","Seanmháthair"]},{"name":"Food","words":["Arán","Cáis","Rís","Iasc","Úll"]},{"name":"Transport","words":["Traein","Eitleán","Carr","Bus","Rothar"]},{"name":"Weather","words":["Báisteach","Sneachta","Gaoth","Ceo","Grian"]}]});
