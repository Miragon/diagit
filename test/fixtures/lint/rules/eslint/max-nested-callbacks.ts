export const nested = (): void => {
  ;[1].forEach(() => {
    ;[2].forEach(() => {
      ;[3].forEach(() => {
        ;[4].forEach(() => {
          ;[5].forEach(() => {
            ;[6].forEach(() => {
              ;[7].forEach(() => {
                ;[8].forEach(() => {
                  ;[9].forEach(() => {
                    ;[10].forEach(() => {
                      ;[11].forEach(() => undefined)
                    })
                  })
                })
              })
            })
          })
        })
      })
    })
  })
}
