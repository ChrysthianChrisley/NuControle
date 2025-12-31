# NuControle

O NuControle é uma aplicação web de análise financeira desenvolvida para processar e visualizar dados de faturas de cartão de crédito. O sistema foi projetado com uma arquitetura *client-side only* (execução exclusiva no navegador), garantindo que dados sensíveis jamais sejam transmitidos para servidores externos.

## Visão Geral

A aplicação resolve a dificuldade de visualização de gastos futuros e recorrentes presentes em extratos bancários tradicionais. Através da leitura de arquivos `.csv` e `.ofx`, o sistema estrutura os dados, identifica padrões de parcelamento e permite a categorização dinâmica de despesas.

### Funcionalidades Principais

* **Processamento Local:** Leitura e parsing de arquivos financeiros utilizando a API FileReader do navegador.
* **Projeção de Passivos Futuros:** Algoritmo de identificação de compras parceladas (padrão `x/y`) para cálculo de comprometimento de renda nos meses subsequentes.
* **Gestão de Assinaturas:** Detecção automática e manual de pagamentos recorrentes.
* **Persistência de Dados:** Utilização de `localStorage` para salvar configurações de categorias, anotações e regras de filtro, mantendo a privacidade do usuário.
* **Relatórios:** Exportação de dados processados em formatos CSV e PDF (via biblioteca jsPDF).

## Privacidade e Segurança

Este software não possui backend. Toda a lógica de negócios, processamento de arquivos e armazenamento de configurações ocorre localmente na máquina do usuário.

* Nenhum dado financeiro é enviado para a nuvem.
* Nenhuma credencial bancária é solicitada.
* O código é aberto e auditável.

## Tecnologias

* HTML5 Semântico
* CSS3 (Variáveis, Flexbox e Grid Layout)
* JavaScript (ES6+)
* Bibliotecas de Terceiros:
    * `jspdf`: Geração de documentos PDF.
    * `jspdf-autotable`: Formatação de tabelas em relatórios PDF.
    * `FontAwesome`: Ícones de interface.

## Instalação e Execução

Não é necessária instalação de dependências ou servidores (Node.js, Python, PHP, etc.).

1.  Clone este repositório:
    ```bash
    git clone [https://github.com/ChrysthianChrisley/NuControle.git](https://github.com/ChrysthianChrisley/NuControle.git)
    ```
2.  Navegue até a pasta do projeto.
3.  Abra o arquivo `index.html` em qualquer navegador moderno (Chrome, Firefox, Edge, Safari).

## Como Utilizar

1.  Exporte sua fatura através do aplicativo da instituição financeira nos formatos CSV ou OFX.
2.  Na interface do NuControle, utilize a área de upload para carregar o arquivo.
3.  O painel será preenchido automaticamente.
4.  Clique sobre categorias ou descrições na tabela para editar e criar regras personalizadas.
5.  Utilize o menu lateral para exportar relatórios consolidados.

## Licença

Este projeto está licenciado sob a licença MIT - veja o arquivo [LICENSE](LICENSE) para detalhes.