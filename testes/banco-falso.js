// Banco de mentira para testes e demonstração. Entra no lugar do supabase-js e só vive na memória da página.
// Escolha a situação pelo endereço: ?cena=prazo, sem-pix, muitos, contador, vazio, fora ou disputado.
// No painel: ?cena=noivos, sozinha ou com novo (nada cadastrado), estranho (nomes difíceis) ou painel-fora.
;(() => {
  const scenes = (new URLSearchParams(location.search).get('cena') || '').split(',')
  const has = (name) => scenes.includes(name)
  const photo = (id) => `https://images.unsplash.com/${id}?w=1000&q=75`
  const uid = () => crypto.randomUUID()
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  window.consultas = []
  window.enviadas = []

  const person = (name, rsvp_status = 'pending', age_group = 'adult') => ({ id: uid(), name, rsvp_status, age_group })
  const family = (access_token, name, guests, more = {}) => ({
    id: uid(), wedding_id: 'w1', access_token, name, head_name: guests[0].name, phone: '27999990000', origin: 'Família Noiva',
    is_wedding_party: false, rsvp_status: 'pending', rsvp_note: '', responded_at: null, invite_sent_at: null, reminded_at: null,
    reminder_count: 0, created_at: '2030-07-01T12:00:00Z',
    guests: guests.map((g, position) => ({ ...g, position })), ...more,
  })
  const gift = (name, price, more = {}) => ({
    id: uid(), wedding_id: 'w1', name, price, description: '', icon: '🎁', kind: 'item', quota_total: 1, taken: 0, links: [], image_path: '',
    created_at: '2030-06-01T12:00:00Z', ...more,
  })
  const shops = ['https://www.amazon.com.br/', 'https://www.mercadolivre.com.br/']

  const db = {
    weddings: [{
      id: 'w1', owner_id: 'noivos', bride: 'Thallyta', groom: 'Emanuel', event_date: '2030-10-12', event_time: '16:00:00',
      location: 'Rancho Mineiro', address: 'Circuito Turístico do Chapéu – Sítio Rancho Mineiro, Estr. do Chapéu, Domingos Martins - ES, 29260-000',
      arrival_notes: 'A entrada fica à direita, depois da ponte. Há estacionamento no local.',
      primary_color: '#8f5f64', secondary_color: '#c8d2bd', title_font: 'Playfair Display', background_url: '',
      rsvp_deadline: has('prazo') ? '2026-01-10' : '2030-08-28',
      dress_code: 'Esporte fino. A cerimônia é ao ar livre.', dress_tips: 'No gramado, prefiram salto grosso ou sapatilha.',
      dress_palette: ['#3f5d4e', '#8a9a7b', '#6b4a63', '#c9b79c'], dress_avoid: ['#ffffff'],
      faq: [
        { q: 'Posso levar crianças?', a: 'O convite é para os nomes que estão no envelope. Desta vez, as crianças ficam em casa.' },
        { q: 'Onde ficar?', a: 'O casamento cai no feriado de 12 de outubro. Reservem cedo.' },
        { q: 'Tem estacionamento?', a: 'Sim, no próprio rancho.' },
      ],
      schedule: [
        { time: '15h', title: 'Chegada', text: 'Cheguem com calma. Há estacionamento no local.', photo: 'vista' },
        { time: '16h', title: 'Cerimônia', text: 'No gramado, de frente para o lago.', photo: 'cerimonia' },
        { time: '17h43', title: 'Pôr do sol', text: 'Boa hora para a foto da família.', photo: '' },
        { time: 'Noite', title: 'Festa', text: 'No mesmo lugar, sem precisar pegar estrada.', photo: 'salao' },
      ],
      pix_key: 'exemplo@exemplo.com', pix_key_type: 'email', pix_name: 'Nome de Exemplo', pix_city: 'Domingos Martin',
    }],
    families: [
      family('oliveira-exemplo-0001', 'Família Oliveira', [person('Marina'), person('Rodrigo'), person('Dona Célia')]),
      family('bruna-exemplo-000002', 'Bruna Tavares', [person('Bruna Tavares')]),
      family('padrinhos-exemplo-03', 'Júlia e Caio', [person('Júlia'), person('Caio')], { is_wedding_party: true }),
      family('grande-exemplo-00004', 'Família Vasconcellos de Albuquerque Neto', [
        person('Maximiliano Vasconcellos'), person('Maria Eduarda Vasconcellos'), person('Dona Hermenegilda'), person('Antônio Carlos'),
        person('Ana Clara Vasconcellos', 'pending', 'child'), person('Benício', 'pending', 'baby'), person('Tia Conceição'), person('Hugo'),
      ]),
    ],
    gifts: [
      gift('Lua de mel', 222, { kind: 'quota', quota_total: has('contador') ? 30 : 10, taken: 2 }),
      gift('Guarda-roupa de casal', 1200, { description: 'Seis portas e quatro gavetas.', links: shops, image_path: photo('photo-1722349674028-a148f4364e43') }),
    ],
    budget_items: [
      { id: uid(), wedding_id: 'w1', name: 'Música', supplier: 'Trio', category: 'Música', amount: 2500, contracted: 2300, amount_paid: 0, due_date: '2030-08-10', notes: '', link: '' },
    ],
    activity_log: [{ id: uid(), wedding_id: 'w1', kind: 'rsvp', message: 'Atividade de exemplo.', created_at: '2030-08-14T12:00:00Z' }],
    wedding_party_info: [{ wedding_id: 'w1', message: 'Que bom ter vocês do nosso lado.', dress_code: 'Eles de terno verde, elas de vestido longo.', arrival: 'Às 14h, na casa do rancho.', rehearsal: '' }],
    wedding_private: [{ wedding_id: 'w1', budget_total: 45000 }],
    gift_reservations: [],
  }
  const w = db.weddings[0]
  if (has('sem-pix')) w.pix_key = ''
  if (has('vazio')) Object.assign(w, { schedule: undefined, faq: [], dress_code: '', dress_tips: '', dress_palette: [], dress_avoid: [], arrival_notes: '' })
  if (has('muitos'))
    db.gifts.push(
      gift('Cafeteira', 689.9, { links: shops, image_path: photo('photo-1607273177147-e7304c4d5d6c') }),
      gift('Jogo de panelas antiaderentes', 549, { links: [shops[0]], image_path: photo('photo-1584990347193-6bebebfeaeee') }),
      ...[['Liquidificador', 180], ['Toalhas de banho', 95], ['Jogo de cama', 260], ['Ferro de passar', 140], ['Aspirador de pó', 890], ['Air fryer', 420], ['Taças de vinho', 120], ['Micro-ondas', 750]].map(([n, p], i) => gift(n, p, { taken: i === 2 ? 1 : 0 })),
    )

  // Painel com dados de meio do caminho. As datas contam a partir de hoje para os avisos fazerem sentido.
  if (has('noivos')) {
    const day = (n) => {
      const d = new Date()
      d.setDate(d.getDate() + n)
      return d.toLocaleDateString('sv-SE')
    }
    const at = (n, time = '12:00') => new Date(`${day(n)}T${time}:00`).toISOString()
    const yes = (name, age) => person(name, 'confirmed', age)
    const no = (name) => person(name, 'declined')
    const add = (name, origin, guests, more = {}) => {
      const f = family(`painel-exemplo-${db.families.length}`.padEnd(20, '0'), name, guests, { origin, invite_sent_at: at(-20), ...more })
      db.families.push(f)
      return f
    }
    db.families = []
    const oliveira = add('Família Oliveira', 'Família Noiva', [yes('Marina'), yes('Rodrigo'), yes('Dona Célia')], { rsvp_note: 'Dona Célia usa cadeira de rodas.' })
    const padrinhos = add('Júlia e Caio', 'Amigo(a) do casal', [yes('Júlia'), yes('Caio')], { is_wedding_party: true })
    add('Bruna Tavares', 'Amigo(a) da Noiva', [person('Bruna Tavares')], { reminder_count: 1, reminded_at: at(-5), phone: '' })
    add('Família Nogueira', 'Família Noivo', [yes('Sérgio'), yes('Patrícia'), person('Lia', 'confirmed', 'child')])
    add('Família Prates', 'Família Noivo', [person('Otávio'), person('Helena'), person('Benício', 'pending', 'baby')])
    add('Diego Antunes', 'Colega de trabalho do Noivo', [no('Diego Antunes')])
    add('Família Sant’Anna', 'Convidado(a) dos pais da noiva', [yes('Lúcia'), no('Geraldo')])
    add('Renata e Téo', 'Amigo(a) do casal', [yes('Renata'), yes('Téo')], { invite_sent_at: null })
    add('Família Coutinho', 'Família Noiva', [person('Vera'), person('Ulisses')], { invite_sent_at: null })
    add('Paulo Meirelles', 'Amigo(a) do Noivo', [person('Paulo Meirelles')], { invite_sent_at: null, is_wedding_party: true })
    const cafeteira = gift('Cafeteira', 689.9, { links: shops, image_path: photo('photo-1607273177147-e7304c4d5d6c'), taken: 1 })
    const panelas = gift('Jogo de panelas antiaderentes', 549, { links: [shops[0]], image_path: photo('photo-1584990347193-6bebebfeaeee'), taken: 1 })
    db.gifts.push(cafeteira, panelas, gift('Jogo de cama', 260, { description: 'Casal, algodão.' }))
    db.gifts[0].taken = 5
    const reserve = (g, f, quantity, method, message = '') =>
      db.gift_reservations.push({ id: uid(), gift_id: g.id, family_id: f.id, quantity, method, message, families: { name: f.name }, created_at: at(-3) })
    reserve(db.gifts[0], oliveira, 3, 'pix', 'Aproveitem muito!')
    reserve(db.gifts[0], padrinhos, 2, 'pix')
    reserve(cafeteira, padrinhos, 1, 'store')
    reserve(panelas, oliveira, 1, 'pix')
    const bill = (name, supplier, category, amount, contracted, amount_paid, due, more = {}) => ({
      id: uid(), wedding_id: 'w1', name, supplier, category, amount, contracted, amount_paid, due_date: due === null ? null : day(due), notes: '', link: '', ...more,
    })
    db.budget_items = [
      bill('Fotógrafo', 'Estúdio de Exemplo', 'Fotografia e vídeo', 4500, 4800, 2400, 5, { link: 'https://exemplo.com/contrato', notes: 'Inclui o álbum.' }),
      bill('Flores do altar', 'Floricultura de Exemplo', 'Decoração e flores', 3200, 3000, 1000, -3),
      bill('Vestido', '', 'Vestuário', 5000, 0, 0, 90),
      bill('Trio de cordas', 'Trio de Exemplo', 'Música', 2500, 2300, 2300, null),
      bill('Alianças', '', 'Alianças', 2800, 0, 0, null),
    ]
    db.activity_log = [
      ['Família Oliveira respondeu: 3 vão.', 0, '09:12'], ['Júlia e Caio escolheram Cafeteira.', -1, '20:40'], ['Lembrete enviado para Bruna Tavares.', -5, '10:05'],
      ['Diego Antunes respondeu: não vai.', -6, '18:22'], ['Flores do altar: conta atualizada no orçamento.', -8, '21:10'], ['Convite enviado para Família Prates.', -20, '11:30'],
    ].map(([message, n, time]) => ({ id: uid(), wedding_id: 'w1', kind: 'rsvp', message, created_at: at(n, time) }))
    if (has('novo')) {
      for (const name of ['families', 'gifts', 'budget_items', 'activity_log', 'wedding_party_info', 'wedding_private', 'gift_reservations']) db[name] = []
      Object.assign(w, { event_date: null, event_time: null, rsvp_deadline: null, location: '', address: '', schedule: [], faq: [], dress_palette: [], dress_avoid: [], pix_key: '', pix_name: '', pix_city: '' })
    }
    if (has('estranho')) {
      const odd = 'Família <img src=x onerror="window.furou=1"> Vasconcellos d\'Albuquerque & "Netos"'
      const f = add(odd, 'Convidado(a) dos pais do noivo', ['Maximilianovasconcellosdealbuquerqueneto', '<b>Zezé</b>', "D'Ávila"].map((n) => person(n)), { rsvp_note: '"<script>window.furou=1</script>"' })
      const g = gift('Conjunto <i>completo</i> de utensílios para churrasqueira a carvão com maleta', 1234567.89, { taken: 1 })
      db.gifts.push(g)
      reserve(g, f, 1, 'store', '<b>Oi</b>')
      db.budget_items.push(bill('Banda <u>completa</u>, som, luz e palco para a noite inteira', 'Fornecedor "de Exemplo" & Filhos', 'Outros', 80000, 98765.43, 100, 400, { notes: '<script>window.furou=1</script>' }))
      db.activity_log.unshift({ id: uid(), wedding_id: 'w1', kind: 'rsvp', message: odd + ' respondeu.', created_at: at(0) })
    }
  }

  const fail = (message, code = 'P0001') => ({ data: null, error: { message, code } })
  const byToken = (token) => db.families.find((f) => f.access_token === token)
  const reservationsOf = (f) => db.gift_reservations.filter((r) => r.family_id === f.id)

  const functions = {
    guest_invite({ p_token }) {
      const f = byToken(p_token)
      if (!f) return { data: null, error: null }
      const { name, head_name, is_wedding_party, rsvp_note, responded_at } = f
      return {
        data: structuredClone({
          family: { name, head_name, is_wedding_party, rsvp_note, responded_at },
          guests: f.guests.map(({ id, name, age_group, rsvp_status }) => ({ id, name, age_group, rsvp_status })),
          party: is_wedding_party ? db.wedding_party_info[0] : null,
          reservations: reservationsOf(f).map(({ id, gift_id, quantity, method }) => ({ id, gift_id, quantity, method })),
          rsvp_deadline: w.rsvp_deadline,
        }),
        error: null,
      }
    },
    guest_rsvp({ p_token, p_answers, p_note }) {
      const f = byToken(p_token)
      for (const a of p_answers) f.guests.find((g) => g.id === a.id).rsvp_status = a.status
      f.rsvp_note = p_note
      return { data: null, error: null }
    },
    reserve_gift({ p_token, p_gift, p_quantity = 1, p_message = '', p_method = 'store' }) {
      const f = byToken(p_token)
      const g = db.gifts.find((x) => x.id === p_gift)
      const quantity = g.kind === 'item' ? 1 : p_quantity
      if (has('disputado')) g.taken = g.quota_total
      if (g.taken + quantity > g.quota_total) return fail('Este presente já foi escolhido por outro convidado.')
      const r = { id: uid(), gift_id: g.id, family_id: f.id, quantity, message: p_message, method: g.kind === 'quota' ? 'pix' : p_method, families: { name: f.name }, created_at: new Date().toISOString() }
      db.gift_reservations.push(r)
      g.taken += quantity
      return { data: { id: r.id, quantity, method: r.method }, error: null }
    },
    cancel_gift_reservation({ p_reservation }) {
      const i = db.gift_reservations.findIndex((r) => r.id === p_reservation)
      const [r] = db.gift_reservations.splice(i, 1)
      db.gifts.find((g) => g.id === r.gift_id).taken -= r.quantity
      return { data: null, error: null }
    },
  }

  // As pessoas moram dentro da família, como na consulta do painel.
  const guests = {
    all: () => db.families.flatMap((f) => f.guests),
    remove: (ids) => db.families.forEach((f) => (f.guests = f.guests.filter((g) => !ids.includes(g.id)))),
    save(row) {
      const old = guests.all().find((g) => g.id === row.id)
      if (old) return Object.assign(old, row)
      const g = { id: uid(), rsvp_status: 'pending', ...row }
      db.families.find((f) => f.id === row.family_id).guests.push(g)
      return g
    },
  }
  function save(name, row) {
    if (name === 'guests') return guests.save(row)
    const old = db[name].find((r) => (row.id ? r.id === row.id : name.startsWith('wedding_') && r.wedding_id === row.wedding_id))
    if (old) return Object.assign(old, row)
    const extra = { families: { guests: [], access_token: uid(), rsvp_note: '', reminder_count: 0 }, gifts: { taken: 0 } }[name]
    const added = { id: uid(), created_at: new Date().toISOString(), ...extra, ...row }
    db[name].unshift(added)
    return added
  }
  function remove(name, ids) {
    if (name === 'guests') return guests.remove(ids)
    db[name] = db[name].filter((r) => !ids.includes(r.id))
  }

  // O suficiente da linguagem do supabase-js para as telas atuais.
  function table(name) {
    let rows = name === 'guests' ? guests.all() : db[name]
    let change = null
    let single = false
    const only = (test) => {
      rows = rows.filter(test)
      if (change === 'delete') remove(name, rows.map((r) => r.id))
      else if (change) rows.forEach((r) => Object.assign(r, change))
      return q
    }
    const write = (row) => ((rows = [row].flat().map((r) => save(name, r))), q)
    const q = {
      select: () => q,
      order: () => q,
      limit: () => q,
      eq: (column, value) => only((r) => r[column] === value),
      in: (column, values) => only((r) => values.includes(r[column])),
      insert: write,
      upsert: write,
      update: (values) => ((change = values), q),
      delete: () => ((change = 'delete'), q),
      single: () => ((single = true), q),
      maybeSingle: () => ((single = true), q),
      then(ok, no) {
        const down = has('painel-fora') && !window.voltou && name === 'families'
        const answer = down ? fail('sem resposta') : { data: structuredClone(single ? rows[0] || null : rows), error: null }
        return wait(has('fora') ? 60000 : 80).then(() => answer).then(ok, no)
      },
    }
    return q
  }

  let user = has('noivos') ? { id: 'noivos' } : null
  window.supabase = {
    createClient: () => ({
      from(name) {
        window.consultas.push(name)
        return table(name)
      },
      async rpc(name, args) {
        window.consultas.push(name)
        await wait(has('fora') ? 60000 : 120)
        return functions[name](args)
      },
      auth: {
        getSession: async () => ({ data: { session: user && { user } } }),
        getUser: async () => ({ data: { user } }),
        async signInWithPassword({ password }) {
          if (password !== 'exemplo-de-senha') return { data: {}, error: { code: 'invalid_credentials', message: 'Invalid login credentials' } }
          user = { id: 'noivos' }
          return { data: { user }, error: null }
        },
        signOut: async () => ((user = null), {}),
      },
      storage: { from: () => ({ getPublicUrl: (path) => ({ data: { publicUrl: path } }), remove: async () => ({}), upload: async (...sent) => (window.enviadas.push(sent), {}) }) },
    }),
  }
})()
