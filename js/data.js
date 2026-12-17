// Khoá học có sẵn (HSK 1 cơ bản). Câu viết sẵn dấu cách để chia ô xếp câu, khi hiện sẽ bỏ dấu cách.
window.COURSE = [
 {id:'c1', name:'Chào hỏi', icon:'👋', color:'#ff5a5f', desc:'Câu chào, cảm ơn, xin lỗi',
  words:[['你好','nǐ hǎo','xin chào'],['谢谢','xièxie','cảm ơn'],['再见','zàijiàn','tạm biệt'],['对不起','duìbuqǐ','xin lỗi'],['没关系','méi guānxi','không sao'],['不客气','bú kèqi','không có gì'],['老师','lǎoshī','thầy cô giáo']],
  sents:[['你好 ， 老师 ！','Chào thầy cô!'],['谢谢 你 ！','Cảm ơn bạn!'],['不客气 。','Không có gì.'],['对不起 ！','Xin lỗi!'],['没关系 。','Không sao.'],['老师 ， 再见 ！','Tạm biệt thầy cô!']]},
 {id:'c2', name:'Giới thiệu bản thân', icon:'🙋', color:'#ff9f1c', desc:'Tôi là ai, tên là gì',
  words:[['我','wǒ','tôi'],['你','nǐ','bạn'],['他','tā','anh ấy'],['她','tā','cô ấy'],['是','shì','là'],['叫','jiào','tên là, gọi'],['什么','shénme','cái gì'],['名字','míngzi','tên'],['中国人','Zhōngguó rén','người Trung Quốc'],['越南人','Yuènán rén','người Việt Nam']],
  sents:[['我 是 越南人 。','Tôi là người Việt Nam.'],['你 叫 什么 名字 ？','Bạn tên là gì?'],['她 是 老师 。','Cô ấy là giáo viên.'],['他 是 中国人 。','Anh ấy là người Trung Quốc.'],['我 叫 小明 。','Tôi tên là Tiểu Minh.']]},
 {id:'c3', name:'Gia đình', icon:'👨‍👩‍👧', color:'#2ec4b6', desc:'Bố mẹ, anh chị em',
  words:[['爸爸','bàba','bố'],['妈妈','māma','mẹ'],['哥哥','gēge','anh trai'],['姐姐','jiějie','chị gái'],['弟弟','dìdi','em trai'],['妹妹','mèimei','em gái'],['家','jiā','nhà, gia đình'],['有','yǒu','có'],['几','jǐ','mấy'],['口','kǒu','miệng; (đếm người trong nhà)']],
  sents:[['我 家 有 四 口 人 。','Nhà tôi có bốn người.'],['你 家 有 几 口 人 ？','Nhà bạn có mấy người?'],['我 有 一 个 妹妹 。','Tôi có một em gái.'],['我 爸爸 是 老师 。','Bố tôi là giáo viên.'],['她 是 我 姐姐 。','Cô ấy là chị gái tôi.']]},
 {id:'c4', name:'Số đếm', icon:'🔢', color:'#5f7cff', desc:'Đếm từ 1 đến 10',
  words:[['一','yī','một'],['二','èr','hai'],['三','sān','ba'],['四','sì','bốn'],['五','wǔ','năm'],['六','liù','sáu'],['七','qī','bảy'],['八','bā','tám'],['九','jiǔ','chín'],['十','shí','mười'],['个','gè','cái, chiếc (lượng từ)']],
  sents:[['我 有 三 个 哥哥 。','Tôi có ba anh trai.'],['我 家 有 五 口 人 。','Nhà tôi có năm người.'],['我 有 六 个 老师 。','Tôi có sáu thầy cô giáo.']]},
 {id:'c5', name:'Ăn uống', icon:'🍜', color:'#9b5de5', desc:'Ăn cơm, uống trà',
  words:[['吃','chī','ăn'],['喝','hē','uống'],['水','shuǐ','nước'],['茶','chá','trà'],['米饭','mǐfàn','cơm'],['喜欢','xǐhuan','thích'],['想','xiǎng','muốn, nghĩ'],['不','bù','không'],['很','hěn','rất'],['好吃','hǎochī','ngon'],['吗','ma','không? (hỏi)']],
  sents:[['我 想 喝 茶 。','Tôi muốn uống trà.'],['我 喜欢 吃 米饭 。','Tôi thích ăn cơm.'],['米饭 很 好吃 。','Cơm rất ngon.'],['你 喝 水 吗 ？','Bạn uống nước không?'],['我 不 想 吃 。','Tôi không muốn ăn.']]},
 {id:'c6', name:'Thời gian', icon:'⏰', color:'#00b4d8', desc:'Hôm nay, ngày mai, mấy giờ',
  words:[['今天','jīntiān','hôm nay'],['明天','míngtiān','ngày mai'],['昨天','zuótiān','hôm qua'],['现在','xiànzài','bây giờ'],['点','diǎn','giờ'],['月','yuè','tháng'],['号','hào','ngày (mùng)'],['星期','xīngqī','tuần, thứ'],['去','qù','đi'],['学校','xuéxiào','trường học']],
  sents:[['今天 星期一 。','Hôm nay thứ Hai.'],['现在 三 点 。','Bây giờ là ba giờ.'],['我 明天 去 学校 。','Ngày mai tôi đến trường.'],['今天 几 月 几 号 ？','Hôm nay ngày mấy tháng mấy?'],['昨天 我 不 想 去 学校 。','Hôm qua tôi không muốn đến trường.']]}
];
window.SAMPLE_SOURCE = `朋友 | péngyou | bạn bè
学习 | xuéxí | học tập
汉语 | Hànyǔ | tiếng Hán
认识 - quen biết
高兴 : vui
我很高兴认识你。| Tôi rất vui được quen bạn.
我和朋友一起学习汉语。| Tôi và bạn bè cùng học tiếng Hán.`;
