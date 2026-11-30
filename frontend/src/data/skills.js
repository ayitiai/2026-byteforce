// Practical guides of the Skills section. Each one explains a way of working
// with JuriPredict and offers a prompt template; [brackets] are for the user to fill.
// They teach how to use the tool: never add legal rules or procedures here.

export const SKILL_CATEGORIES = [
  { id: 'discover', label: 'Découvrir JuriPredict' },
  { id: 'write', label: 'Rédiger' },
  { id: 'analyze', label: 'Analyser' },
  { id: 'procedures', label: 'Préparer une démarche' },
]

export const SKILLS = [
  {
    id: 'bien-poser-une-question',
    category: 'discover',
    title: 'Bien poser une question',
    summary: 'Obtenez une réponse utile en donnant le bon contexte.',
    steps: [
      'Décrivez les faits dans l’ordre, sans noms ni données personnelles.',
      'Précisez le texte ou le domaine concerné si vous le connaissez.',
      'Dites ce que vous attendez : une explication, une liste ou un résumé.',
    ],
    prompt: 'Voici ma situation : [faits, sans données personnelles]. Explique-moi simplement quels textes du droit haïtien peuvent s’appliquer.',
  },
  {
    id: 'choisir-sa-formule',
    category: 'discover',
    title: 'Choisir entre Standard et Pro',
    summary: 'Pro cite ses sources ; Standard donne une première approche.',
    steps: [
      'Choisissez Pro pour une question juridique précise : la réponse cite les textes.',
      'Choisissez Standard pour une première explication générale, sans sources.',
      'Changez de formule dans le menu en haut de l’assistant.',
    ],
    prompt: 'Explique-moi en termes simples ce que signifie [notion juridique].',
  },
  {
    id: 'verifier-une-reponse',
    category: 'discover',
    title: 'Vérifier une réponse',
    summary: 'Contrôlez les sources avant de vous appuyer sur une réponse.',
    steps: [
      'Ouvrez les sources citées sous la réponse.',
      'Comparez la réponse au texte officiel et à sa date.',
      'Si l’enjeu est important, demandez conseil à un professionnel du droit.',
    ],
    prompt: 'Quels articles précis appuient ta réponse précédente, et quelles en sont les limites ?',
  },
  {
    id: 'rediger-un-courrier',
    category: 'write',
    title: 'Rédiger un courrier juridique',
    summary: 'Préparez un brouillon clair, à relire avant tout envoi.',
    steps: [
      'Indiquez le destinataire, l’objet et les faits essentiels.',
      'Demandez un ton adapté : neutre, ferme ou conciliant.',
      'Relisez le brouillon et faites vérifier les références citées.',
    ],
    prompt: 'Aide-moi à rédiger un brouillon de courrier à [destinataire] au sujet de [objet]. Faits : [faits essentiels]. Ton souhaité : [neutre, ferme ou conciliant].',
  },
  {
    id: 'resumer-un-texte',
    category: 'write',
    title: 'Résumer un texte juridique',
    summary: 'Transformez un article difficile en points faciles à retenir.',
    steps: [
      'Copiez le passage exact du texte que vous voulez comprendre.',
      'Demandez un résumé en langage simple.',
      'Gardez toujours le texte original à côté du résumé.',
    ],
    prompt: 'Résume ce passage en langage simple, puis liste les points importants : [passage du texte].',
  },
  {
    id: 'analyser-une-situation',
    category: 'analyze',
    title: 'Analyser une situation',
    summary: 'Identifiez les pistes possibles et ce qu’il reste à préciser.',
    steps: [
      'Exposez les faits et leur chronologie.',
      'Demandez les pistes possibles et les textes à consulter.',
      'Notez les informations manquantes signalées dans la réponse.',
    ],
    prompt: 'Analyse cette situation en droit haïtien : [faits et chronologie]. Indique les pistes possibles, les textes à consulter et les informations manquantes.',
  },
  {
    id: 'analyser-un-document',
    category: 'analyze',
    title: 'Analyser un document',
    summary: 'Repérez les points clés, les obligations et les dates.',
    steps: [
      'Joignez le document avec le trombone ou collez l’extrait utile.',
      'Retirez les données personnelles qui ne sont pas nécessaires.',
      'Demandez les points clés, les obligations et les dates importantes.',
    ],
    prompt: 'Analyse ce document et liste ses points clés, les obligations de chaque partie et les dates importantes : [extrait du document].',
  },
  {
    id: 'preparer-une-demarche',
    category: 'procedures',
    title: 'Préparer une démarche juridique',
    summary: 'Faites la liste des étapes et des documents à vérifier.',
    steps: [
      'Décrivez votre objectif et votre situation.',
      'Demandez les étapes à vérifier et les documents à réunir.',
      'Confirmez chaque étape auprès de l’organisme compétent.',
    ],
    prompt: 'Je souhaite [objectif de la démarche] en Haïti. Quelles étapes dois-je vérifier, quels documents préparer et quel organisme contacter ?',
  },
]
