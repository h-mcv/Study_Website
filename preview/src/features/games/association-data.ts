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
