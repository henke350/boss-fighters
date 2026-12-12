# GameData type IDs

Every type ID (GUID) that appears in the original app's `GameData` file, with the class it stands
for. Read from `libil2cpp.so` and `global-metadata.dat` of app version 2.0.1216; see
[ANALYSIS.md §5.2 and §5.6](ANALYSIS.md) for the method. Offsets are into
`GameData.decompressed.bin` of version 2.0.1213 (the file analysed in ANALYSIS.md).

Source of each name:

- **class (serializer constructor)**: the GUID string is passed to the base constructor of the
  class's nested `Serializer` (or of the serializer factory). The address is the instruction in
  `libil2cpp.so` that loads the string literal.
- **enum / class (`[SerializedType]`)** and **interface (`[IdentifyedType]`)**: the GUID is in an
  attribute on the type, read from the IL2CPP metadata.

The table order is the order in which the types first appear, which is also their index in the
reader's type table: a `*` reference with index _n_ means row _n_ (counting from 0). _First offset_
is the position of the `B` byte right before the GUID.

| Index | Type ID                                | Class                                                                                          | Source                                    | First offset |
| ----- | -------------------------------------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------- | ------------ |
| 0     | `FB409A1F-FC77-44E6-B92C-9070258802AB` | `KillTheBoss.Public.GameData`                                                                  | class (serializer constructor), 0x164f494 | 3            |
| 1     | `7D987E3E-1D73-44A6-B3D3-DE11FEF62A81` | `KillTheBoss.Public.Cards.Elements.PlainAttack`                                                | class (serializer constructor), 0x1671994 | 108          |
| 2     | `F41017CA-ADDF-42AA-8C6F-EA88E493F6CC` | `KillTheBoss.Public.Bosses.DynamicValues.ConstDecimalValue`                                    | class (serializer constructor), 0x16c00c8 | 146          |
| 3     | `E62DA4D1-E39A-4F52-B6B7-5A0684AC9B68` | `KillTheBoss.Public.Cards.Elements.GeneralEffectOrDescription`                                 | class (serializer constructor), 0x16687d4 | 199          |
| 4     | `F7EEFDAF-2CC0-40C1-89D3-E0444B07F96D` | `KillTheBoss.Public.Cards.Elements.CustomTag`                                                  | class (serializer constructor), 0x1661ec0 | 306          |
| 5     | `3EA43721-2376-43AF-8B81-006EE9A611A6` | `KillTheBoss.Public.Cards.Elements.TriggerActionEffect`                                        | class (serializer constructor), 0x167c98c | 355          |
| 6     | `11A3C7C5-13EF-42FE-93EB-140B10C30B70` | `KillTheBoss.Public.Bosses.Triggers.Actions.MessageAction`                                     | class (serializer constructor), 0x16ae034 | 393          |
| 7     | `ABC7A4E8-B6C1-438D-9B50-B4B494DD9B05` | `KillTheBoss.Public.Cards.Elements.Defense`                                                    | class (serializer constructor), 0x1663008 | 659          |
| 8     | `EF1CCF82-9ABC-42A8-8FE1-84619AC83A8F` | `KillTheBoss.Public.Cards.Elements.SupportAttack`                                              | class (serializer constructor), 0x167a560 | 1407         |
| 9     | `70BAA443-2B6F-4820-98F3-266605D43CB4` | `KillTheBoss.Public.Cards.Elements.PushOtherPlayer`                                            | class (serializer constructor), 0x1672f68 | 1780         |
| 10    | `B262FA09-64B2-4406-A054-C96DC77B9BCF` | `KillTheBoss.Public.Cards.Elements.DrawCards`                                                  | class (serializer constructor), 0x1666e14 | 1873         |
| 11    | `EFA89284-F554-4F3E-81BB-DA2E734963FA` | `KillTheBoss.Public.Bosses.DynamicValues.ContextValue`                                         | class (serializer constructor), 0x16c0adc | 2236         |
| 12    | `14D93669-69A2-461E-A563-A7E236673A73` | `KillTheBoss.Public.Cards.Elements.Haste`                                                      | class (serializer constructor), 0x166ad00 | 2273         |
| 13    | `298241EB-3A07-43AD-B3CF-FFE6C6380E13` | `KillTheBoss.Public.Cards.Elements.RemoveState`                                                | class (serializer constructor), 0x1675dec | 3848         |
| 14    | `C7B8DC37-1806-4986-BE68-5A3B6C4328A0` | `KillTheBoss.Public.Bosses.Triggers.Actions.ConditionalTriggerAction`                          | class (serializer constructor), 0x16a5f00 | 3969         |
| 15    | `0A2C7683-6126-43A4-BA04-DE9997291E5A` | `KillTheBoss.Public.Bosses.Triggers.Conditions.HasFlagCondition`                               | class (serializer constructor), 0x169aee0 | 4105         |
| 16    | `68FDFF7C-0631-4206-A80B-BFCCA6C5FA51` | `KillTheBoss.Public.Bosses.Triggers.Actions.SetFlagAction`                                     | class (serializer constructor), 0x16bbc50 | 4176         |
| 17    | `555E2805-6C98-45CC-997F-DD521691B73E` | `KillTheBoss.Public.Bosses.Triggers.Actions.ExecuteCardElementAction`                          | class (serializer constructor), 0x16ab110 | 4294         |
| 18    | `A9804E46-57BC-444D-A1F8-0A5A79F884B1` | `KillTheBoss.Public.Bosses.Triggers.Actions.AddBuffAction`                                     | class (serializer constructor), 0x169fad8 | 6517         |
| 19    | `E40741FF-AC86-47E6-B772-9FD0343469B1` | `KillTheBoss.Public.Bosses.Triggers.CardElementExecutedTrigger`                                | class (serializer constructor), 0x1690648 | 6562         |
| 20    | `ABBC2480-C467-4F2A-A5CB-FC39C08C0459` | `Tools.Internal.PropertyTreeVew.DynamicSlots.PropertyTreeViewValueSlotSerializerFactory`       | class (serializer constructor), 0x173afd4 | 6598         |
| 21    | `4B66B534-DA66-4E38-A4D3-B586D26C868A` | `KillTheBoss.Public.Bosses.Triggers.Conditions.ConditionTypes`                                 | enum (`[SerializedType]`)                 | 6615         |
| 22    | `32D312DF-6548-4352-8B13-C148F50CC743` | `KillTheBoss.Public.Bosses.Triggers.Conditions.ICondition`                                     | interface (`[IdentifyedType]`)            | 6632         |
| 23    | `DA0C9E18-8A56-45C1-90A5-61D9A0FDB183` | `KillTheBoss.Public.Bosses.Triggers.Conditions.CurrentPlayerIsRaceOrClassCondition`            | class (serializer constructor), 0x169aa48 | 6657         |
| 24    | `7E08BC3D-3D5C-4790-9639-AF90639CE12F` | `KillTheBoss.Public.Bosses.Triggers.Actions.ModifyCardElementValueOnCardElementExecutedAction` | class (serializer constructor), 0x16afb54 | 6712         |
| 25    | `4D79B468-32EA-4683-88FE-F460E5D88FAB` | `KillTheBoss.Public.Bosses.DynamicValues.ValueTypes`                                           | enum (`[SerializedType]`)                 | 6810         |
| 26    | `2F430D0D-0768-42C8-87F9-5796D9B408AE` | `KillTheBoss.Public.Bosses.DynamicValues.IValue`                                               | interface (`[IdentifyedType]`)            | 6827         |
| 27    | `341B46FD-9A88-43B9-B69F-26A1195FB9B2` | `KillTheBoss.Public.Bosses.DynamicValues.DecimalBinaryOperator`                                | class (serializer constructor), 0x16c157c | 6898         |
| 28    | `34BFAE63-1F27-4128-B490-9FA53FDA64A1` | `KillTheBoss.Public.Bosses.Triggers.Actions.RemoveBuffAction`                                  | class (serializer constructor), 0x16b9178 | 7058         |
| 29    | `C90B087F-3F6B-4C81-883C-2DF1789B5765` | `KillTheBoss.Public.Buffs.Buff`                                                                | class (serializer constructor), 0x167da74 | 7105         |
| 30    | `3051C363-C381-4D0B-8BFC-B6E928D446A5` | `KillTheBoss.Public.Cards.CardElementTypes`                                                    | enum (`[SerializedType]`)                 | 7154         |
| 31    | `86049C41-62C9-41AD-AC42-B00C38B34E84` | `KillTheBoss.Public.Bosses.Triggers.CardPlayedTrigger`                                         | class (serializer constructor), 0x1691298 | 7183         |
| 32    | `20F7A32B-96A1-46A3-850F-4028F36C6CA5` | `KillTheBoss.Public.Bosses.Triggers.Conditions.ValueCompareCondition`                          | class (serializer constructor), 0x169f268 | 7289         |
| 33    | `F5572DAD-CAD6-4299-92D6-629DB33764F1` | `KillTheBoss.Public.Bosses.DynamicValues.ConstStringValue`                                     | class (serializer constructor), 0x16c0654 | 7347         |
| 34    | `C08F6C7E-75AC-49A9-B869-C4F5D432BF77` | `KillTheBoss.Public.Cards.Elements.Taunt`                                                      | class (serializer constructor), 0x167b9d8 | 9916         |
| 35    | `6B02C729-890B-4554-8339-56AD1F706B3A` | `KillTheBoss.Public.Bosses.Triggers.Conditions.SimpleBinaryCondition`                          | class (serializer constructor), 0x169d258 | 10667        |
| 36    | `B2CDE3DC-B956-4702-87F1-47AFA9F750AB` | `KillTheBoss.Public.Bosses.Triggers.Conditions.NotCondition`                                   | class (serializer constructor), 0x169c540 | 10785        |
| 37    | `DCF563AC-23D5-4A9F-820B-CDF048A36F50` | `KillTheBoss.Public.Bosses.DynamicValues.RuntimeValue`                                         | class (serializer constructor), 0x16c3de0 | 10843        |
| 38    | `8D7602E2-9A3E-4E2C-83A6-D69D75FC9D05` | `KillTheBoss.Public.Cards.Elements.Heal`                                                       | class (serializer constructor), 0x166c4d8 | 12973        |
| 39    | `5AC954A7-F9AF-4797-9A9E-95C567F2F95D` | `KillTheBoss.Public.Bosses.DynamicValues.RandomDecimalRange`                                   | class (serializer constructor), 0x16c37dc | 13312        |
| 40    | `66A76957-2516-4FB7-8656-ACE8D1799575` | `KillTheBoss.Public.Cards.Elements.ApplyWeakeningState`                                        | class (serializer constructor), 0x165fb8c | 14562        |
| 41    | `44A3553B-D84C-4129-808B-1A8F29F4DD64` | `KillTheBoss.Public.Cards.WeakeningStates`                                                     | enum (`[SerializedType]`)                 | 14638        |
| 42    | `FFAA7300-8FF6-4F4B-851F-16EBBDB430E5` | `KillTheBoss.Public.Cards.Elements.ShieldIgnoringDamage`                                       | class (serializer constructor), 0x167850c | 15368        |
| 43    | `57CB92C6-1A74-476A-93F6-BB0BF96346CB` | `KillTheBoss.Public.Cards.Elements.RemoveBossAttackEffect`                                     | class (serializer constructor), 0x1674bac | 15646        |
| 44    | `2D2B9C73-DB8D-46C9-97EB-67D0DA952262` | `KillTheBoss.Public.Bosses.DynamicValues.ContextCardId`                                        | class (`[SerializedType]`)                | 16520        |
| 45    | `96B25B70-04A3-4E72-A4FE-865F5AA2EF6A` | `KillTheBoss.Public.Bosses.Triggers.Conditions.ContextCardHasCardElement`                      | class (serializer constructor), 0x1699b6c | 17073        |
| 46    | `A416A96B-6EE5-4016-A82E-A337F3068DA1` | `KillTheBoss.Public.Bosses.Triggers.Actions.SetBossLifeToValueTriggerAction`                   | class (serializer constructor), 0x16bb008 | 18843        |
| 47    | `4586644A-A9F7-4676-AF81-BDE5DDA0541B` | `KillTheBoss.Public.Cards.Elements.HeroClass`                                                  | class (serializer constructor), 0x166fbf4 | 19119        |
| 48    | `53557978-8075-4004-B32A-D26D5B0BDC16` | `KillTheBoss.Public.Cards.Elements.HeroRace`                                                   | class (serializer constructor), 0x166feec | 20446        |
| 49    | `878E60EC-F04A-4868-9562-BEEF191F2DCB` | `KillTheBoss.Public.Bosses.Triggers.Actions.CompositeAction`                                   | class (serializer constructor), 0x16a42dc | 23936        |
| 50    | `AFA2DFF6-9433-4442-9EC7-7AEC26BB4313` | `KillTheBoss.Public.Cards.Elements.CustomFrontBackground`                                      | class (serializer constructor), 0x1661738 | 26310        |
| 51    | `8B3235F4-BBFB-4AFD-A9C2-B7EA8FD1A6FD` | `KillTheBoss.Public.Bosses.Triggers.Actions.RemovePlayedCardElement`                           | class (serializer constructor), 0x16b9684 | 27625        |
| 52    | `EC943E21-1B98-45ED-B803-5747D9B01161` | `KillTheBoss.Public.Cards.Elements.BonusCard`                                                  | class (serializer constructor), 0x1660e20 | 28156        |
| 53    | `BDDF1D4E-48A0-4F52-A341-7783BC8EB1FB` | `KillTheBoss.Public.Bosses.Triggers.RoundPhaseTrigger`                                         | class (serializer constructor), 0x16922e0 | 31265        |
| 54    | `DEE4EFD5-B5D6-402E-A41D-37FBD9D28C82` | `KillTheBoss.Public.Bosses.DynamicValues.DataKeyedContextValue`                                | class (serializer constructor), 0x16c0ec4 | 31706        |
| 55    | `17C31634-53A1-43FE-AFFC-278FD6742B76` | `KillTheBoss.Public.Bosses.Triggers.BossAttackResolvedTrigger`                                 | class (serializer constructor), 0x168f748 | 35085        |
| 56    | `00F4B8D7-9203-4719-A47E-91D6ABCB6BE3` | `KillTheBoss.Public.Bosses.Triggers.Conditions.ContextCardHasTagCondition`                     | class (serializer constructor), 0x169a048 | 38288        |
| 57    | `83DC071B-3D6B-4C88-9F5A-D5312F2F1EDB` | `KillTheBoss.Public.Bosses.Triggers.ShieldAttackedTrigger`                                     | class (serializer constructor), 0x169353c | 42951        |
| 58    | `37C4C686-D228-4044-8AF4-088A6179120F` | `KillTheBoss.Public.Bosses.Triggers.Conditions.ContextShieldVisualEqualsCondition`             | class (serializer constructor), 0x169a588 | 43409        |
| 59    | `6A956EC8-7B00-4D90-9841-CC48A4E98FC0` | `KillTheBoss.Public.Bosses.DynamicValues.ConditionalValue`                                     | class (serializer constructor), 0x16bf8f4 | 43547        |
| 60    | `40A96001-67D2-4846-B381-5D87CA0B93B0` | `KillTheBoss.Public.Bosses.Triggers.TurnStartedTrigger`                                        | class (serializer constructor), 0x16982c4 | 45097        |
| 61    | `299A136A-9722-45CF-9F9E-86168C1C3AB1` | `KillTheBoss.Public.Bosses.Triggers.BossLifeChangedTrigger`                                    | class (serializer constructor), 0x168fc1c | 45891        |
| 62    | `3CEFB708-695D-45C9-87C4-B40C50AB8C3A` | `KillTheBoss.Public.Cards.Elements.GetDamage`                                                  | class (serializer constructor), 0x1669af4 | 55426        |
| 63    | `66FFC378-7ECA-4107-8784-096E59668F65` | `KillTheBoss.Public.Bosses.Triggers.Actions.ChangeTurnsNextRoundForPlayerAction`               | class (serializer constructor), 0x16a2a70 | 57308        |
| 64    | `EDF3E025-BE6E-48B0-BBF7-1B5331FC3D0E` | `KillTheBoss.Public.Cards.Elements.DestroyOneKindOfShield`                                     | class (serializer constructor), 0x1665000 | 59077        |
| 65    | `EC29E441-5E58-4EDD-A040-C70A2373A701` | `KillTheBoss.Public.Cards.Elements.RepeatCard`                                                 | class (serializer constructor), 0x167757c | 63129        |
| 66    | `4D03E1CE-F87B-40F2-B189-90495C3D3918` | `KillTheBoss.Public.Bosses.Triggers.Actions.BossDropEffectsTriggerAction`                      | class (serializer constructor), 0x16a1a1c | 71894        |
| 67    | `510182AC-D10E-483B-951C-FE5F01CB9C0E` | `KillTheBoss.Public.Bosses.Triggers.Actions.ModifyPlayersBossAttackValue`                      | class (serializer constructor), 0x16b2d64 | 72843        |
| 68    | `CDBC9625-19FB-4635-9EAD-50056160EED5` | `KillTheBoss.Public.Bosses.Triggers.Actions.SaveTappedPlayerData`                              | class (serializer constructor), 0x16b9d20 | 77441        |
| 69    | `F9B85112-B605-4479-9AD0-7E9728DD9047` | `KillTheBoss.Public.Bosses.Triggers.Actions.DenyCardAction`                                    | class (serializer constructor), 0x16a89c8 | 78373        |
| 70    | `006C3439-D453-4716-856F-FB51D2BACACD` | `KillTheBoss.Public.Bosses.BossVariant`                                                        | class (serializer constructor), 0x168943c | 106812       |
| 71    | `00DED0BD-57D3-49A4-9698-F9B5868B40E8` | `KillTheBoss.Public.Bosses.BossAttack`                                                         | class (serializer constructor), 0x1680508 | 106935       |
| 72    | `D891AA02-512E-4A83-823B-C41AD80F0802` | `KillTheBoss.Public.Bosses.BossAttackEffectGeneral`                                            | class (serializer constructor), 0x1682c84 | 107612       |
| 73    | `605FA41B-D41C-49C8-AA0A-FCF7E6C44CB2` | `KillTheBoss.Public.Bosses.BossShield`                                                         | class (serializer constructor), 0x1684dfc | 108328       |
| 74    | `E881F5EF-EA02-4E2C-AC8D-7633BFC4A07E` | `KillTheBoss.Public.Cards.AttackKinds`                                                         | enum (`[SerializedType]`)                 | 108423       |
| 75    | `E98D0BAE-DDC0-4CD9-B0E3-0D3448020760` | `KillTheBoss.Public.Bosses.Triggers.Actions.EnDisableShieldOrAttack`                           | class (serializer constructor), 0x16a9ea4 | 109817       |
| 76    | `20EC95D4-278F-47C4-8DB8-E13F8ED17D4F` | `Tools.Internal.BinarySerialization.Serializers.System.GuidSerializer`                         | class (serializer constructor), 0x174c250 | 109853       |
| 77    | `5BBE1C72-554B-4167-BAAF-FC4580A1B6EF` | `KillTheBoss.Public.Bosses.DynamicValues.TruncateDecimalPrecision`                             | class (serializer constructor), 0x16c4368 | 113788       |
| 78    | `E62F557F-6561-4CE9-8081-4B0622560FC8` | `KillTheBoss.Public.Bosses.Triggers.Conditions.BattleRoarFlagCondition`                        | class (serializer constructor), 0x1698a64 | 116976       |
| 79    | `1F99564E-0DEB-4568-8EFC-409DCBEF379A` | `KillTheBoss.Public.Bosses.Triggers.Actions.ModifyShieldValueAction`                           | class (serializer constructor), 0x16b5530 | 122085       |
| 80    | `4CE84950-9B3F-4A8C-B2E1-C649FFB3883B` | `KillTheBoss.Public.Bosses.Triggers.WinTrigger`                                                | class (serializer constructor), 0x16985a8 | 125307       |
| 81    | `3AE43371-8D9C-4C25-85C3-69D19FF30E0D` | `KillTheBoss.Public.Bosses.Triggers.LoseTrigger`                                               | class (serializer constructor), 0x16919d0 | 125450       |
| 82    | `D4220601-5374-4B9E-B147-0B744A28A2D0` | `KillTheBoss.Public.Bosses.Triggers.Actions.ExecuteAllBossAttacksAction`                       | class (serializer constructor), 0x16aa774 | 140866       |
| 83    | `07DD404E-B866-4003-AE23-ABE4333C7D1B` | `KillTheBoss.Public.Bosses.Triggers.Actions.EnDisableAttackSlotAction`                         | class (serializer constructor), 0x16a91ac | 140982       |
| 84    | `CFD69964-5A42-4CD5-B94D-8B5F3C9E1594` | `KillTheBoss.Public.Bosses.Triggers.Actions.RedrawShieldsAction`                               | class (serializer constructor), 0x16b8564 | 358616       |
| 85    | `4BF898FF-7AB9-4BA0-97B9-9AB1B72DB886` | `KillTheBoss.Public.Bosses.Triggers.Actions.RedrawAttacksAction`                               | class (serializer constructor), 0x16b74ec | 361977       |
| 86    | `EBCABE91-B107-4A7B-9905-E43C42F46D94` | `KillTheBoss.Public.Bosses.Triggers.Actions.CurrentPlayerGetsEffectTriggerAction`              | class (serializer constructor), 0x16a8174 | 366139       |
| 87    | `29C1CD4D-12A1-4279-9D18-AB300E6ACB7E` | `KillTheBoss.Public.Bosses.Triggers.Conditions.IsShieldDrawnCondition`                         | class (serializer constructor), 0x169b67c | 383486       |
| 88    | `D6EE87BA-6F33-405F-8E76-75B7B9813AA3` | `KillTheBoss.Public.Bosses.BossAttackEffectExplosion`                                          | class (serializer constructor), 0x16820f0 | 408434       |
| 89    | `9497C7EE-9DC1-4C40-AA04-A5E986425ECE` | `KillTheBoss.Public.Bosses.Triggers.Actions.LoseAction`                                        | class (serializer constructor), 0x16ad13c | 481466       |
| 90    | `FE8EC57E-231A-4625-B558-8D4F8001AD84` | `KillTheBoss.Public.Bosses.Triggers.ShieldOverkillTrigger`                                     | class (serializer constructor), 0x1693ce0 | 490967       |
| 91    | `EB658735-5766-4D53-BAC3-A75908DAC161` | `KillTheBoss.Public.Bosses.Triggers.Actions.SetTriggerContextValue`                            | class (serializer constructor), 0x16bc73c | 491091       |
| 92    | `606A0335-279D-4321-8EA5-9C39CCB96360` | `KillTheBoss.Public.Bosses.Triggers.Actions.ForEachAction`                                     | class (serializer constructor), 0x16ac4f8 | 509268       |
| 93    | `AB30EBAB-8139-416C-810B-CF9011B389DB` | `KillTheBoss.Public.Bosses.Triggers.Actions.AddRemoveClearValueOfNamedListAction`              | class (serializer constructor), 0x16a0bd0 | 509306       |
| 94    | `E1CC5E36-45A3-407C-BF93-9A28CE29D0AE` | `KillTheBoss.Public.Bosses.DynamicValues.NamedListCountValue`                                  | class (serializer constructor), 0x16c2334 | 516086       |
| 95    | `62BF10AD-9BD1-40E2-AFDF-C7C3F3B2BE61` | `KillTheBoss.Public.Bosses.Triggers.Conditions.NamedListContainsElementCondition`              | class (serializer constructor), 0x169bfcc | 518616       |
| 96    | `1929731A-8507-4E55-82BA-3F2ED9915267` | `Tools.Internal.BinarySerialization.Serializers.System.StringSerializer`                       | class (serializer constructor), 0x174d55c | 630347       |
| 97    | `90F65427-0349-4029-BF27-C36C8C1359D9` | `Tools.Internal.BinarySerialization.Serializers.System.IntSerializer`                          | class (serializer constructor), 0x174c430 | 630391       |
| 98    | `D4641E1C-DCFD-49E7-91D2-DF464F2575BF` | `KillTheBoss.Public.Bosses.DynamicValues.ElementFromNamedListValue`                            | class (serializer constructor), 0x16c1cec | 635720       |
| 99    | `C7246A9D-D8EA-4202-A481-0520E5173B04` | `KillTheBoss.Public.Bosses.DynamicValues.PlayerTurnsValue`                                     | class (serializer constructor), 0x16c3028 | 669945       |
| 100   | `5A0B07B1-C5E8-4278-BD2F-55827B3779EF` | `KillTheBoss.Public.Bosses.DynamicValues.PlayerTextWithTurnOffsetValue`                        | class (serializer constructor), 0x16c2a28 | 703897       |
| 101   | `FEDD0CAA-E610-4DF0-A8BD-727BD490AA2D` | `KillTheBoss.Public.Bosses.Triggers.Actions.ModifyEnrageAction`                                | class (serializer constructor), 0x16b157c | 713080       |
| 102   | `2D91F474-2B99-4F12-96F0-E5C93D9B4E26` | `KillTheBoss.Public.Bosses.Triggers.Actions.AddPlayerTurnsThisRoundAction`                     | class (serializer constructor), 0x16a011c | 756003       |
| 103   | `4A896198-A1BD-4CEC-A682-355249D5FDC3` | `Tools.Public.Localization.LocalizationsCodes`                                                 | enum (`[SerializedType]`)                 | 817199       |
| 104   | `07316E88-ED31-45CB-B33E-8B7AC8D9A010` | `Tools.Internal.Changelog.ChangelogVersion`                                                    | class (serializer constructor), 0x17454fc | 817234       |
| 105   | `2EC95D71-C8C9-4B14-B08A-FE2DE457D216` | `Tools.Internal.Changelog.ChangelogEntry`                                                      | class (serializer constructor), 0x174631c | 817267       |
| 106   | `050B0FA5-5AEB-43EF-BFE9-CFD1E9DC9DE0` | `KillTheBoss.Public.Challenges.Challenge`                                                      | class (serializer constructor), 0x1657624 | 837757       |
