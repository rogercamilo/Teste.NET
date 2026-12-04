# Resumo de Entregas — Fundação Técnica (dez/2026)

**Para:** stakeholders · **Período:** dezembro/2026 · **Natureza:** fundação, segurança e experiência

> **Em uma linha:** nesta leva não lançamos uma funcionalidade nova de vitrine — investimos na **base** do produto: reduzimos risco (segurança e falhas), deixamos o app mais resiliente e um pouco mais rápido no funil, e tornamos a evolução futura mais barata e segura. É o trabalho que não aparece na tela, mas que sustenta todas as próximas entregas.

---

## Contexto

O Formattio está em go-to-market, vendendo para comunidades e institutos católicos — um público de **letramento digital intermediário**, majoritariamente no celular, em instituições que se importam com segurança de dados (LGPD) e confiança. Nesse momento, a prioridade não é só adicionar recursos: é garantir que a **fundação** aguente crescer sem acumular dívida que, lá na frente, vira incêndio (uma migração dolorosa, uma vulnerabilidade exposta, uma tela que quebra na mão do usuário menos digital).

Esta leva atacou exatamente isso.

---

## O que foi entregue

### 1. Dependências em dia e seguras
- Atualização das últimas bibliotecas críticas pendentes (motor de PDF e processador de pagamentos) para versões **suportadas e sem vulnerabilidades conhecidas**.
- Correção de uma vulnerabilidade de segurança recém-publicada numa biblioteca interna.
- **Resultado:** o produto está patcheado, em versões com suporte ativo, e sem CVEs críticas em aberto.

### 2. Modernização do "motor" de navegação e layout
Cinco melhorias estruturais no núcleo que monta cada tela do sistema:
- **Resiliência a falhas:** quando algo dá errado numa página, o erro agora fica contido, sem derrubar o app inteiro, e a equipe é avisada automaticamente.
- **Navegação consistente:** rótulos e trilhas de navegação passaram a ter uma única fonte de verdade — eliminando divergências e corrigindo pequenos textos que liam errado.
- **Páginas públicas mais leves:** removemos uma chamada de rede desnecessária no carregamento das páginas de marketing e login.
- **Segurança centralizada:** as regras de proteção do navegador (headers de segurança) e o controle de acesso por organização passaram a ter um ponto único — reduzindo o risco de inconsistência.

---

## O valor para o negócio

Separado honestamente entre **o que o usuário percebe** e **o que o protege sem aparecer**.

### O usuário percebe (experiência)
- **Menos "telas quebradas".** Antes, um erro inesperado podia deixar a tela em branco — assustador para um público pouco digital, que interpreta como "perdi tudo". Agora o erro aparece de forma calma, dentro do app, com ação clara de recuperação. E, como a equipe passa a ser notificada, falhas que antes passavam despercebidas são encontradas e corrigidas.
- **Funil um pouco mais rápido.** As páginas de marketing e login carregam com uma requisição a menos — relevante no celular com conexão fraca, e no go-to-market cada fração de segundo na landing afeta conversão.
- **Acabamento.** Documentos em PDF renderizam melhor; textos de navegação que liam errado foram corrigidos.

### Protege sem aparecer (risco e confiança)
- **Postura de segurança e conformidade.** Dependências patcheadas, vulnerabilidade corrigida, headers de segurança consistentes e isolamento entre organizações com um ponto único de controle. O usuário não vê — mas, para vender a instituições que levam LGPD a sério, "mantido e seguro" é um **ativo comercial e de confiança**.

### Acelera o futuro (velocidade)
- **Evolução mais barata e segura.** Reorganizamos as partes mais sensíveis do código (navegação, sessão, segurança) para que mexer nelas seja mais rápido e com menos risco de bug. O retorno aparece em "as próximas entregas saem mais rápido e quebram menos" — que o usuário sente como um produto **cada vez mais estável e polido**.

---

## Como medimos / garantimos qualidade

Toda entrega passou por verificação antes de ir ao ar:
- Testes automatizados (493 no total) + verificação de tipos + build de produção.
- Verificação visual das telas afetadas.
- Comparação byte-a-byte das regras de segurança antes/depois, inclusive em produção.
- Barreira automática contra novas vulnerabilidades em cada mudança.
- Deploy em produção confirmado em cada caso.

---

## Enquadramento honesto

Esta leva **não é uma funcionalidade de manchete**. É, em grande parte, "manutenção da casa" — o trabalho que ninguém elogia no dia, mas que evita o incêndio futuro. Ranqueando por percepção imediata do usuário: resiliência a falhas > velocidade do funil > acabamento > segurança/fundação (invisível).

O valor real não é "ficou bonito e rápido hoje". É: **o produto ficou mais à prova de falha para um público vulnerável, mais seguro para vender a instituições, e mais barato de evoluir daqui pra frente.** Para um produto em go-to-market, reduzir risco e aumentar velocidade costuma valer mais que uma feature isolada — porque sustenta todas as próximas.

---

## O que fica para depois

Backlog consciente, de prioridade baixa (retomar quando houver motivo concreto):
- Tipagem incremental nas rotas internas de API (robustez de desenvolvimento).
- Pré-renderização parcial do "esqueleto" das telas (ganho de velocidade percebida; invasivo — só se performance virar prioridade).

No backlog maior da plataforma, fora deste tema, o que permanece é majoritariamente não-técnico: pentest externo independente, autenticação em duas etapas obrigatória para perfis de gestão e validação jurídica de cláusulas — itens de segurança e negócio já mapeados.
